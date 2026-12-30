import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssetHistoryAction,
  AssetTaskStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/permissions';
import { normalizeChecklist } from '../asset-types/checklist.shared';
import { MailService, type MailResult } from '../mail/mail.service';
import {
  addRecurrence,
  normalizeRecurrence,
  toDateOnly,
  todayUtc,
} from '../asset-types/recurrence.shared';
import { AssignAssetTaskDto } from './dto/assign-asset-task.dto';
import { CreateAssetTaskDto } from './dto/create-asset-task.dto';
import { ListAssetTasksDto } from './dto/list-asset-tasks.dto';
import { TransitionAssetTaskDto } from './dto/transition-asset-task.dto';
import { UpdateAssetTaskDto } from './dto/update-asset-task.dto';
import { FollowUpService } from './follow-up.service';
import { TaskAccess, whereTaskTeam, type TaskRef } from './task-access';

function statusToAction(status: AssetTaskStatus): AssetHistoryAction {
  switch (status) {
    case AssetTaskStatus.SCHEDULED:
      return AssetHistoryAction.TASK_SCHEDULED;
    case AssetTaskStatus.DONE:
      return AssetHistoryAction.TASK_DONE;
    case AssetTaskStatus.CANCELLED:
      return AssetHistoryAction.TASK_CANCELLED;
  }
}

function isoDate(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

/** `{ dueDate: { from, to } }` when the deadline moved, else `{}`. */
function dueDateDiff(before: Date | null, after: Date | null): Prisma.JsonObject {
  const a = isoDate(before);
  const b = isoDate(after);
  return a === b ? {} : { dueDate: { from: a, to: b } };
}

const ASSIGNEE_SELECT = {
  select: { id: true, email: true, displayName: true },
} satisfies Prisma.UserDefaultArgs;

const CHECKLIST_ITEM_SELECT = {
  id: true,
  label: true,
  doneAt: true,
  doneBy: ASSIGNEE_SELECT,
} satisfies Prisma.TaskChecklistItemSelect;

/**
 * Every task read returns the assignee slice so the UI never needs a user
 * lookup, and the asset's team because it applies when the task has none.
 */
const TASK_INCLUDE = {
  assignee: ASSIGNEE_SELECT,
  asset: { select: { teamId: true } },
  checklist: { select: CHECKLIST_ITEM_SELECT, orderBy: { order: 'asc' } },
  _count: { select: { notes: true } },
} satisfies Prisma.AssetTaskInclude;

/** Cross-asset list adds a slice of the asset. */
const TASK_LIST_INCLUDE = {
  ...TASK_INCLUDE,
  asset: {
    select: {
      id: true,
      identifier: true,
      label: true,
      typeId: true,
      teamId: true,
      brand: true,
      model: true,
    },
  },
} satisfies Prisma.AssetTaskInclude;

export type TaskWithAssignee = Prisma.AssetTaskGetPayload<{ include: typeof TASK_INCLUDE }>;

function assigneeName(u: { displayName: string | null; email: string } | null): string | null {
  return u ? u.displayName ?? u.email : null;
}

/**
 * Nested write turning the current checklist into `labels`. Each label claims the
 * first unclaimed item with the same text, which keeps its tick; the rest is
 * created unticked or deleted.
 */
function checklistRewrite(
  current: { id: string; label: string }[],
  labels: string[],
): Prisma.TaskChecklistItemUpdateManyWithoutTaskNestedInput {
  const unclaimed = [...current];
  const create: { label: string; order: number }[] = [];
  const update: { where: { id: string }; data: { order: number } }[] = [];
  labels.forEach((label, order) => {
    const at = unclaimed.findIndex((i) => i.label === label);
    if (at === -1) create.push({ label, order });
    else update.push({ where: { id: unclaimed.splice(at, 1)[0].id }, data: { order } });
  });
  return { deleteMany: { id: { in: unclaimed.map((i) => i.id) } }, update, create };
}

@Injectable()
export class AssetTasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly followUps: FollowUpService,
    private readonly mail: MailService,
  ) {}

  async listForAsset(assetId: string): Promise<TaskWithAssignee[]> {
    await this.assertAssetExists(assetId);
    return this.prisma.assetTask.findMany({
      where: { assetId, active: true },
      include: TASK_INCLUDE,
      orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
    });
  }

  /**
   * Cross-asset task list for the "Tâches" page. Only active tasks on active
   * assets; defaults to SCHEDULED when no status filter is given so the page
   * opens on actionable work. Callers without TASK_READ_ALL only ever see
   * their own tasks and those of their self-serve teams, whatever filters they pass.
   */
  async list(filters: ListAssetTasksDto, actor: AuthUser) {
    const access = await TaskAccess.load(this.prisma, actor);
    if (!access.canEnter) throw new ForbiddenException('Permission insuffisante.');

    const and: Prisma.AssetTaskWhereInput[] = [access.where()];
    const where: Prisma.AssetTaskWhereInput = {
      active: true,
      asset: { active: true },
      status: filters.status ?? AssetTaskStatus.SCHEDULED,
      AND: and,
    };
    if (filters.teamId) and.push(whereTaskTeam([filters.teamId]));
    if (filters.typeId) where.asset = { active: true, typeId: filters.typeId };

    if (filters.mine) where.assigneeId = actor.id;
    else if (filters.assigneeId) where.assigneeId = filters.assigneeId;

    const due: Prisma.DateTimeNullableFilter = {};
    if (filters.overdue) {
      due.lt = todayUtc();
      where.status = AssetTaskStatus.SCHEDULED;
    }
    if (filters.dueBefore) due.lte = toDateOnly(filters.dueBefore);
    if (filters.dueAfter) due.gte = toDateOnly(filters.dueAfter);
    if (due.lt || due.lte || due.gte) where.dueDate = due;

    if (filters.search) {
      const s = filters.search;
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { asset: { identifier: { contains: s, mode: 'insensitive' } } },
        { asset: { label: { contains: s, mode: 'insensitive' } } },
      ];
    }

    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 50;
    const skip = (page - 1) * pageSize;

    const [items, total] = await Promise.all([
      this.prisma.assetTask.findMany({
        where,
        skip,
        take: pageSize,
        include: TASK_LIST_INCLUDE,
        orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
      }),
      this.prisma.assetTask.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  /** Users that can be picked as assignee. Admitted users only (any row is admitted). */
  async listAssignees(actor: AuthUser) {
    const access = await TaskAccess.load(this.prisma, actor);
    if (!access.canListAssignees) throw new ForbiddenException('Permission insuffisante.');
    return this.prisma.user.findMany({
      select: { id: true, email: true, displayName: true },
      orderBy: [{ displayName: 'asc' }, { email: 'asc' }],
    });
  }

  async create(
    assetId: string,
    dto: CreateAssetTaskDto,
    actor: AuthUser,
  ): Promise<TaskWithAssignee> {
    const asset = await this.assertAssetExists(assetId);

    let name = dto.name?.trim();
    let description = dto.description?.trim() || null;
    let teamId: string | null = dto.teamId ?? null;
    let intervalSource = dto.recurrenceInterval;
    let unitSource = dto.recurrenceUnit;
    let checklist = normalizeChecklist(dto.checklist);
    let templateId: string | null = null;

    if (dto.templateId) {
      const tpl = await this.prisma.assetTypeTaskTemplate.findUnique({
        where: { id: dto.templateId },
      });
      if (!tpl) {
        throw new BadRequestException('Modèle de tâche introuvable.');
      }
      templateId = tpl.id;
      name = name ?? tpl.name;
      description = dto.description === undefined ? tpl.description : description;
      teamId = dto.teamId === undefined ? tpl.teamId : teamId;
      intervalSource =
        dto.recurrenceInterval === undefined ? tpl.recurrenceInterval : intervalSource;
      unitSource =
        dto.recurrenceUnit === undefined ? tpl.recurrenceUnit : unitSource;
      checklist = dto.checklist === undefined ? tpl.checklist : checklist;
    }

    if (!name) {
      throw new BadRequestException(
        'Le nom de la tâche est requis (ou utilisez un modèle).',
      );
    }
    if (teamId) await this.assertTeamExists(teamId);
    const access = await TaskAccess.load(this.prisma, actor);
    this.assertCanManage(access, { teamId, assigneeId: null, asset });
    const assigneeId = dto.assigneeId ?? null;
    const assignee = assigneeId ? await this.getAssignee(assigneeId) : null;
    const rec = normalizeRecurrence(intervalSource, unitSource);

    // Explicit due date wins; otherwise a recurring task is first due one
    // period from today, and a one-off task has no deadline until someone sets one.
    let dueDate: Date | null = null;
    if (dto.dueDate) {
      dueDate = toDateOnly(dto.dueDate);
    } else if (dto.dueDate === undefined && rec.interval && rec.unit) {
      dueDate = addRecurrence(todayUtc(), rec.interval, rec.unit);
    }

    return this.prisma.$transaction(async (tx) => {
      const task = await tx.assetTask.create({
        data: {
          assetId,
          templateId,
          name,
          description,
          teamId,
          assigneeId,
          recurrenceInterval: rec.interval,
          recurrenceUnit: rec.unit,
          dueDate,
          status: AssetTaskStatus.SCHEDULED,
          checklist: { create: checklist.map((label, order) => ({ label, order })) },
        },
        include: TASK_INCLUDE,
      });
      await tx.assetHistory.create({
        data: {
          assetId,
          actorId: actor.id,
          action: AssetHistoryAction.TASK_SCHEDULED,
          taskId: task.id,
          changes: dueDateDiff(null, dueDate),
        },
      });
      if (assignee) {
        await tx.assetHistory.create({
          data: {
            assetId,
            actorId: actor.id,
            action: AssetHistoryAction.TASK_ASSIGNED,
            taskId: task.id,
            changes: { assignee: { from: null, to: assigneeName(assignee) } },
          },
        });
      }
      return task;
    });
  }

  async update(id: string, dto: UpdateAssetTaskDto, actor: AuthUser): Promise<TaskWithAssignee> {
    const existing = await this.get(id);
    const access = await TaskAccess.load(this.prisma, actor);
    this.assertCanManage(access, existing);
    if (dto.teamId) await this.assertTeamExists(dto.teamId);
    if (dto.teamId !== undefined) {
      // Handing the task to a team also takes rights on that team's tasks.
      this.assertCanManage(access, { ...existing, teamId: dto.teamId });
    }
    const interval =
      dto.recurrenceInterval === undefined
        ? existing.recurrenceInterval
        : dto.recurrenceInterval;
    const unit =
      dto.recurrenceUnit === undefined ? existing.recurrenceUnit : dto.recurrenceUnit;
    const rec = normalizeRecurrence(interval, unit);
    if (dto.checklist && existing.status === AssetTaskStatus.DONE) {
      throw new BadRequestException(
        'Cette tâche est déjà effectuée. Planifiez-la de nouveau pour modifier sa liste d’actions.',
      );
    }
    return this.prisma.assetTask.update({
      where: { id },
      include: TASK_INCLUDE,
      data: {
        checklist: dto.checklist
          ? checklistRewrite(existing.checklist, normalizeChecklist(dto.checklist))
          : undefined,
        name: dto.name?.trim() ?? undefined,
        description:
          dto.description === undefined
            ? undefined
            : dto.description?.trim() || null,
        teamId: dto.teamId === undefined ? undefined : dto.teamId ?? null,
        recurrenceInterval: rec.interval,
        recurrenceUnit: rec.unit,
        dueDate:
          dto.dueDate === undefined
            ? undefined
            : dto.dueDate
              ? toDateOnly(dto.dueDate)
              : null,
      },
    });
  }

  /**
   * (Re)assign a task, or take / hand back one's own in a self-serve team.
   * Audited as TASK_ASSIGNED with the names in `changes`.
   */
  async assign(id: string, dto: AssignAssetTaskDto, actor: AuthUser): Promise<TaskWithAssignee> {
    const existing = await this.get(id);
    const access = await TaskAccess.load(this.prisma, actor);
    if (!access.canAssignTo(existing, dto.assigneeId ?? null)) {
      throw new ForbiddenException('Vous ne pouvez pas assigner cette tâche.');
    }
    if (!existing.active) {
      throw new BadRequestException('Cette tâche a été retirée et ne peut plus être assignée.');
    }
    const next = dto.assigneeId ? await this.getAssignee(dto.assigneeId) : null;
    if ((existing.assigneeId ?? null) === (next?.id ?? null)) return existing;

    return this.prisma.$transaction(async (tx) => {
      // Conditional on the assignee we checked: two colleagues may take the same task at once.
      const { count } = await tx.assetTask.updateMany({
        where: { id, assigneeId: existing.assigneeId },
        data: { assigneeId: next?.id ?? null },
      });
      if (count === 0) {
        throw new ConflictException('L’assignation vient de changer. Actualisez la page.');
      }
      const updated = await tx.assetTask.findUniqueOrThrow({ where: { id }, include: TASK_INCLUDE });
      await tx.assetHistory.create({
        data: {
          assetId: existing.assetId,
          actorId: actor.id,
          action: AssetHistoryAction.TASK_ASSIGNED,
          taskId: id,
          changes: {
            assignee: { from: assigneeName(existing.assignee), to: assigneeName(next) },
          },
        },
      });
      return updated;
    });
  }

  async deactivate(id: string, actor: AuthUser): Promise<{ id: string }> {
    const existing = await this.get(id);
    this.assertCanManage(await TaskAccess.load(this.prisma, actor), existing);
    await this.prisma.assetTask.update({
      where: { id },
      data: { active: false },
    });
    return { id };
  }

  /**
   * Status transitions. Anyone with TASK_ASSIGN may transition any task; a
   * TASK_READ_OWN holder may only transition tasks assigned to them. A
   * team's manager and members add to that on its tasks (see TaskAccess).
   *
   * The audit row always records the *requested* action (TASK_DONE even when
   * a recurring task is immediately re-armed), with the deadline move in
   * `changes` so the timeline can show "Échéance : A → B".
   *
   * - SCHEDULED: optional `dueDate` resets the deadline.
   * - DONE on a one-off task: status DONE, lastDoneAt = now.
   * - DONE on a recurring task: lastDoneAt = now, dueDate = today + period
   *   (or the explicit `dueDate`), and status stays SCHEDULED.
   * - CANCELLED: status CANCELLED; deadline untouched.
   *
   * DONE requires every checklist action to be ticked. The completed list goes
   * into the history row, and the ticks are cleared whenever a new occurrence
   * starts (recurring task re-armed, or a DONE task planned again).
   *
   * With `followUp` (DONE only), the team's manager is e-mailed once the
   * execution is committed: a mail failure is reported, never rolled back into
   * a lost execution.
   */
  async transition(
    id: string,
    dto: TransitionAssetTaskDto,
    actor: AuthUser,
  ): Promise<TaskWithAssignee & { followUp?: MailResult }> {
    const existing = await this.get(id);
    const access = await TaskAccess.load(this.prisma, actor);
    if (!access.canAct(existing)) {
      throw new ForbiddenException('Vous ne pouvez pas agir sur cette tâche.');
    }
    if (!existing.active) {
      throw new BadRequestException(
        'Cette tâche a été retirée et ne peut plus être transitionnée.',
      );
    }
    if (dto.followUp && dto.status !== AssetTaskStatus.DONE) {
      throw new BadRequestException('Le suivi rapide accompagne seulement une tâche effectuée.');
    }
    const action = statusToAction(dto.status);
    const notes = dto.notes?.trim() || null;
    const prepared = dto.followUp ? await this.followUps.prepare(existing, notes, actor) : null;
    const recurring = existing.recurrenceInterval !== null && existing.recurrenceUnit !== null;

    const data: Prisma.AssetTaskUpdateInput = { status: dto.status };
    let nextDue: Date | null = existing.dueDate;

    if (dto.status === AssetTaskStatus.SCHEDULED && dto.dueDate !== undefined) {
      nextDue = dto.dueDate ? toDateOnly(dto.dueDate) : null;
    }

    if (dto.status === AssetTaskStatus.DONE) {
      data.lastDoneAt = new Date();
      if (recurring) {
        data.status = AssetTaskStatus.SCHEDULED;
        nextDue = dto.dueDate
          ? toDateOnly(dto.dueDate)
          : addRecurrence(
              todayUtc(),
              existing.recurrenceInterval as number,
              existing.recurrenceUnit!,
            );
      }
    }

    data.dueDate = nextDue;

    const changes = dueDateDiff(existing.dueDate, nextDue);
    if (prepared) changes.followUp = { from: null, to: prepared.managerName };

    const startsNewOccurrence =
      data.status === AssetTaskStatus.SCHEDULED &&
      (dto.status === AssetTaskStatus.DONE || existing.status === AssetTaskStatus.DONE);

    const { updated, event } = await this.prisma.$transaction(async (tx) => {
      if (dto.status === AssetTaskStatus.DONE) {
        // Read inside the transaction: ticks may have moved since `existing`.
        const items = await tx.taskChecklistItem.findMany({
          where: { taskId: id },
          orderBy: { order: 'asc' },
        });
        const remaining = items.filter((i) => !i.doneAt).length;
        if (remaining > 0) {
          throw new BadRequestException(
            remaining === 1
              ? 'Il reste 1 action à cocher avant de marquer la tâche effectuée.'
              : `Il reste ${remaining} actions à cocher avant de marquer la tâche effectuée.`,
          );
        }
        if (items.length > 0) {
          changes.checklist = { from: null, to: items.map((i) => i.label).join(' · ') };
        }
      }
      if (startsNewOccurrence) {
        await tx.taskChecklistItem.updateMany({
          where: { taskId: id },
          data: { doneAt: null, doneById: null },
        });
      }
      const updated = await tx.assetTask.update({ where: { id }, data, include: TASK_INCLUDE });
      const event = await tx.assetHistory.create({
        data: {
          assetId: existing.assetId,
          actorId: actor.id,
          action,
          taskId: id,
          changes,
          notes,
        },
      });
      return { updated, event };
    });
    if (!prepared) return updated;

    const followUp = await this.mail.send(prepared.mail);
    if (followUp !== 'SENT') {
      changes.followUp = { from: null, to: `${prepared.managerName} (courriel non envoyé)` };
      await this.prisma.assetHistory.update({ where: { id: event.id }, data: { changes } });
    }
    return { ...updated, followUp };
  }

  /**
   * Tick or untick one action. Same rights as a transition (see TaskAccess).
   * Not mirrored in AssetHistory: who/when lives on the item, and the TASK_DONE
   * row records the completed list.
   */
  async toggleChecklistItem(id: string, itemId: string, done: boolean, actor: AuthUser) {
    const task = await this.get(id);
    const access = await TaskAccess.load(this.prisma, actor);
    if (!access.canAct(task)) {
      throw new ForbiddenException('Vous ne pouvez pas agir sur cette tâche.');
    }
    const item = task.checklist.find((i) => i.id === itemId);
    if (!item) throw new NotFoundException(`Action ${itemId} introuvable.`);
    if (!task.active || task.status !== AssetTaskStatus.SCHEDULED) {
      throw new BadRequestException(
        'Seules les actions d’une tâche planifiée peuvent être cochées ou décochées.',
      );
    }
    // Already in the requested state: keep the original author and time.
    if ((item.doneAt !== null) === done) return item;
    return this.prisma.taskChecklistItem.update({
      where: { id: itemId },
      data: { doneAt: done ? new Date() : null, doneById: done ? actor.id : null },
      select: CHECKLIST_ITEM_SELECT,
    });
  }

  async listHistory(id: string, actor: AuthUser) {
    const task = await this.get(id);
    const access = await TaskAccess.load(this.prisma, actor);
    if (!access.canRead(task)) {
      throw new ForbiddenException('Vous ne pouvez pas consulter cette tâche.');
    }
    return this.prisma.assetHistory.findMany({
      where: { taskId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        actor: { select: { id: true, email: true, displayName: true } },
      },
    });
  }

  async get(id: string): Promise<TaskWithAssignee> {
    const found = await this.prisma.assetTask.findUnique({
      where: { id },
      include: TASK_INCLUDE,
    });
    if (!found) throw new NotFoundException(`Tâche ${id} introuvable.`);
    return found;
  }

  private assertCanManage(access: TaskAccess, task: TaskRef): void {
    if (access.canManage(task)) return;
    throw new ForbiddenException('Vous ne pouvez pas gérer les tâches de cette équipe.');
  }

  private async getAssignee(userId: string) {
    const found = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, displayName: true },
    });
    if (!found) throw new BadRequestException(`Utilisateur ${userId} introuvable.`);
    return found;
  }

  private async assertAssetExists(id: string): Promise<{ teamId: string | null }> {
    const found = await this.prisma.physicalAsset.findUnique({
      where: { id },
      select: { teamId: true },
    });
    if (!found) throw new NotFoundException(`Actif ${id} introuvable.`);
    return found;
  }

  private async assertTeamExists(teamId: string): Promise<void> {
    const found = await this.prisma.team.findUnique({
      where: { id: teamId },
      select: { id: true },
    });
    if (!found) {
      throw new BadRequestException(`Équipe ${teamId} introuvable.`);
    }
  }
}

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssetHistoryAction,
  AssetTaskStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../shared/infrastructure/database/prisma.service';
import { hasPermission, type AuthUser } from '@abritek/toast-shared';
import {
  addRecurrence,
  normalizeRecurrence,
  toDateOnly,
  todayUtc,
} from '../../shared/domain/recurrence';
import { AssignAssetTaskBody } from '../ui/http/assign-asset-task.body';
import { CreateAssetTaskBody } from '../ui/http/create-asset-task.body';
import { ListAssetTasksQuery } from '../ui/http/list-asset-tasks.query';
import { TransitionAssetTaskBody } from '../ui/http/transition-asset-task.body';
import { UpdateAssetTaskBody } from '../ui/http/update-asset-task.body';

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

/** Every task read returns the assignee slice so the UI never needs a user lookup. */
const TASK_INCLUDE = {
  assignee: ASSIGNEE_SELECT,
  _count: { select: { notes: true } },
} satisfies Prisma.AssetTaskInclude;

/** Cross-asset list adds a slice of the asset. */
const TASK_LIST_INCLUDE = {
  ...TASK_INCLUDE,
  asset: {
    select: { id: true, identifier: true, typeId: true, brand: true, model: true },
  },
} satisfies Prisma.AssetTaskInclude;

export type TaskWithAssignee = Prisma.AssetTaskGetPayload<{ include: typeof TASK_INCLUDE }>;

function assigneeName(u: { displayName: string | null; email: string } | null): string | null {
  return u ? u.displayName ?? u.email : null;
}

@Injectable()
export class AssetTasksService {
  constructor(private readonly prisma: PrismaService) {}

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
   * their own tasks, whatever filters they pass.
   */
  async list(filters: ListAssetTasksQuery, actor: AuthUser) {
    const where: Prisma.AssetTaskWhereInput = {
      active: true,
      asset: { active: true },
      status: filters.status ?? AssetTaskStatus.SCHEDULED,
    };
    if (filters.teamId) where.teamId = filters.teamId;
    if (filters.typeId) where.asset = { active: true, typeId: filters.typeId };

    if (!hasPermission(actor, 'TASK_READ_ALL') || filters.mine) {
      where.assigneeId = actor.id;
    } else if (filters.assigneeId) {
      where.assigneeId = filters.assigneeId;
    }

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
  listAssignees() {
    return this.prisma.user.findMany({
      select: { id: true, email: true, displayName: true },
      orderBy: [{ displayName: 'asc' }, { email: 'asc' }],
    });
  }

  async create(
    assetId: string,
    dto: CreateAssetTaskBody,
    actor: AuthUser,
  ): Promise<TaskWithAssignee> {
    await this.assertAssetExists(assetId);

    let name = dto.name?.trim();
    let description = dto.description?.trim() || null;
    let teamId: string | null = dto.teamId ?? null;
    let intervalSource = dto.recurrenceInterval;
    let unitSource = dto.recurrenceUnit;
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
    }

    if (!name) {
      throw new BadRequestException(
        'Le nom de la tâche est requis (ou utilisez un modèle).',
      );
    }
    if (teamId) await this.assertTeamExists(teamId);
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

  async update(id: string, dto: UpdateAssetTaskBody): Promise<TaskWithAssignee> {
    const existing = await this.get(id);
    if (dto.teamId) await this.assertTeamExists(dto.teamId);
    const interval =
      dto.recurrenceInterval === undefined
        ? existing.recurrenceInterval
        : dto.recurrenceInterval;
    const unit =
      dto.recurrenceUnit === undefined ? existing.recurrenceUnit : dto.recurrenceUnit;
    const rec = normalizeRecurrence(interval, unit);
    return this.prisma.assetTask.update({
      where: { id },
      include: TASK_INCLUDE,
      data: {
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

  /** (Re)assign a task. Audited as TASK_ASSIGNED with the names in `changes`. */
  async assign(id: string, dto: AssignAssetTaskBody, actor: AuthUser): Promise<TaskWithAssignee> {
    const existing = await this.get(id);
    if (!existing.active) {
      throw new BadRequestException('Cette tâche a été retirée et ne peut plus être assignée.');
    }
    const next = dto.assigneeId ? await this.getAssignee(dto.assigneeId) : null;
    if ((existing.assigneeId ?? null) === (next?.id ?? null)) return existing;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.assetTask.update({
        where: { id },
        data: { assigneeId: next?.id ?? null },
        include: TASK_INCLUDE,
      });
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

  async deactivate(id: string): Promise<{ id: string }> {
    await this.get(id);
    await this.prisma.assetTask.update({
      where: { id },
      data: { active: false },
    });
    return { id };
  }

  /**
   * Status transitions. Anyone with TASK_ASSIGN may transition any task; a
   * TASK_READ_OWN holder may only transition tasks assigned to them.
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
   */
  async transition(
    id: string,
    dto: TransitionAssetTaskBody,
    actor: AuthUser,
  ): Promise<TaskWithAssignee> {
    const existing = await this.get(id);
    this.assertCanAct(existing, actor);
    if (!existing.active) {
      throw new BadRequestException(
        'Cette tâche a été retirée et ne peut plus être transitionnée.',
      );
    }
    const action = statusToAction(dto.status);
    const notes = dto.notes?.trim() || null;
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

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.assetTask.update({ where: { id }, data, include: TASK_INCLUDE });
      await tx.assetHistory.create({
        data: {
          assetId: existing.assetId,
          actorId: actor.id,
          action,
          taskId: id,
          changes: dueDateDiff(existing.dueDate, nextDue),
          notes,
        },
      });
      return updated;
    });
  }

  async listHistory(id: string, actor: AuthUser) {
    const task = await this.get(id);
    this.assertCanSee(task, actor);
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

  /** TASK_ASSIGN acts on anything; otherwise only the assignee may act. */
  private assertCanAct(task: TaskWithAssignee, actor: AuthUser): void {
    if (hasPermission(actor, 'TASK_ASSIGN')) return;
    if (task.assigneeId === actor.id) return;
    throw new ForbiddenException(
      'Vous ne pouvez agir que sur les tâches qui vous sont assignées.',
    );
  }

  private assertCanSee(task: TaskWithAssignee, actor: AuthUser): void {
    if (hasPermission(actor, 'TASK_READ_ALL')) return;
    if (task.assigneeId === actor.id) return;
    throw new ForbiddenException(
      'Vous ne pouvez consulter que les tâches qui vous sont assignées.',
    );
  }

  private async getAssignee(userId: string) {
    const found = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, displayName: true },
    });
    if (!found) throw new BadRequestException(`Utilisateur ${userId} introuvable.`);
    return found;
  }

  private async assertAssetExists(id: string): Promise<void> {
    const found = await this.prisma.physicalAsset.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!found) throw new NotFoundException(`Actif ${id} introuvable.`);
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

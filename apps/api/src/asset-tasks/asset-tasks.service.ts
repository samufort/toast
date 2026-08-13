import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssetHistoryAction,
  AssetTask,
  AssetTaskStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/permissions';
import { normalizeRecurrence } from '../asset-types/recurrence.shared';
import { CreateAssetTaskDto } from './dto/create-asset-task.dto';
import { TransitionAssetTaskDto } from './dto/transition-asset-task.dto';
import { UpdateAssetTaskDto } from './dto/update-asset-task.dto';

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

@Injectable()
export class AssetTasksService {
  constructor(private readonly prisma: PrismaService) {}

  async listForAsset(assetId: string): Promise<AssetTask[]> {
    await this.assertAssetExists(assetId);
    return this.prisma.assetTask.findMany({
      where: { assetId, active: true },
      orderBy: [{ createdAt: 'asc' }],
    });
  }

  async create(
    assetId: string,
    dto: CreateAssetTaskDto,
    actor: AuthUser,
  ): Promise<AssetTask> {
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
    const rec = normalizeRecurrence(intervalSource, unitSource);

    return this.prisma.$transaction(async (tx) => {
      const task = await tx.assetTask.create({
        data: {
          assetId,
          templateId,
          name,
          description,
          teamId,
          recurrenceInterval: rec.interval,
          recurrenceUnit: rec.unit,
          status: AssetTaskStatus.SCHEDULED,
        },
      });
      await tx.assetHistory.create({
        data: {
          assetId,
          actorId: actor.id,
          action: AssetHistoryAction.TASK_SCHEDULED,
          taskId: task.id,
          changes: {},
        },
      });
      return task;
    });
  }

  async update(id: string, dto: UpdateAssetTaskDto): Promise<AssetTask> {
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
      data: {
        name: dto.name?.trim() ?? undefined,
        description:
          dto.description === undefined
            ? undefined
            : dto.description?.trim() || null,
        teamId: dto.teamId === undefined ? undefined : dto.teamId ?? null,
        recurrenceInterval: rec.interval,
        recurrenceUnit: rec.unit,
      },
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

  async transition(
    id: string,
    dto: TransitionAssetTaskDto,
    actor: AuthUser,
  ): Promise<AssetTask> {
    const existing = await this.get(id);
    if (!existing.active) {
      throw new BadRequestException(
        'Cette tâche a été retirée et ne peut plus être transitionnée.',
      );
    }
    const action = statusToAction(dto.status);
    const notes = dto.notes?.trim() || null;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.assetTask.update({
        where: { id },
        data: { status: dto.status },
      });
      await tx.assetHistory.create({
        data: {
          assetId: existing.assetId,
          actorId: actor.id,
          action,
          taskId: id,
          changes: {},
          notes,
        },
      });
      return updated;
    });
  }

  async listHistory(id: string) {
    await this.get(id);
    return this.prisma.assetHistory.findMany({
      where: { taskId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        actor: { select: { id: true, email: true, displayName: true } },
      },
    });
  }

  async get(id: string): Promise<AssetTask> {
    const found = await this.prisma.assetTask.findUnique({ where: { id } });
    if (!found) throw new NotFoundException(`Tâche ${id} introuvable.`);
    return found;
  }

  private async assertAssetExists(id: string): Promise<void> {
    const found = await this.prisma.physicalAsset.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!found) throw new NotFoundException(`Asset ${id} not found`);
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

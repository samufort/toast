import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Permission } from '@prisma/client';

import { hasPermission, type AuthUser } from '@abritek/toast-shared';

import type { Mail } from '../../mail';
import { PrismaService } from '../../shared/infrastructure/database/prisma.service';
import { taskTeamId, type TaskRef } from './task-access';

type FollowUpTask = TaskRef & {
  id: string;
  name: string;
  assetId: string;
  lastDoneAt: Date | null;
};

const DATE_TIME = new Intl.DateTimeFormat('fr-CA', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'America/Toronto',
});

/**
 * « Suivi rapide »: when executing a task, the person ticks a box and the
 * manager of the task's team gets an e-mail saying what was done and noted.
 */
@Injectable()
export class FollowUpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Build the e-mail before the execution is recorded, so that a team without a
   * manager is a 400 with nothing saved. `task.lastDoneAt` is then still the
   * previous execution, which bounds the notes to include.
   */
  async prepare(
    task: FollowUpTask,
    comment: string | null,
    actor: AuthUser,
  ): Promise<{ managerName: string; mail: Mail }> {
    const manager = await this.getManager(task);
    const [asset, notes] = await Promise.all([
      this.prisma.physicalAsset.findUniqueOrThrow({
        where: { id: task.assetId },
        select: { identifier: true, label: true, brand: true, model: true },
      }),
      this.prisma.taskNote.findMany({
        where: { taskId: task.id, createdAt: { gt: task.lastDoneAt ?? undefined } },
        orderBy: { createdAt: 'asc' },
        select: {
          body: true,
          author: { select: { email: true, displayName: true } },
          _count: { select: { attachments: true } },
        },
      }),
    ]);

    const assetName = asset.label ? `${asset.label} (${asset.identifier})` : asset.identifier;
    const lines = [
      `${actor.displayName ?? actor.email} a effectué une tâche et demande un suivi rapide.`,
      '',
      `Tâche : ${task.name}`,
      `Actif : ${assetName}, ${asset.brand} ${asset.model}`,
      `Effectuée le : ${DATE_TIME.format(new Date())}`,
    ];
    if (comment) lines.push('', 'Commentaire :', comment);
    if (notes.length) {
      lines.push('', 'Notes d’exécution :');
      for (const n of notes) {
        const files = n._count.attachments;
        const author = n.author ? (n.author.displayName ?? n.author.email) : 'Utilisateur supprimé';
        lines.push(
          `- ${author} : ${[
            n.body,
            files ? `${files} fichier${files > 1 ? 's' : ''} dans Toast` : null,
          ]
            .filter(Boolean)
            .join(' — ')}`,
        );
      }
    }
    // The manager's role alone doesn't open the asset sheet.
    if (hasPermission(manager, Permission.PHYSICAL_ASSET_READ)) {
      const origin = this.config.get<string>('WEB_ORIGIN', 'http://localhost:5173');
      lines.push('', `Voir dans Toast : ${origin}/assets/${task.assetId}/edit`);
    }
    return {
      managerName: manager.displayName ?? manager.email,
      mail: {
        to: manager.email,
        replyTo: actor.email,
        subject: `Suivi rapide : ${task.name} — ${asset.label ?? asset.identifier}`,
        text: lines.join('\n'),
      },
    };
  }

  private async getManager(task: TaskRef): Promise<AuthUser> {
    const teamId = taskTeamId(task);
    const team = teamId
      ? await this.prisma.team.findUnique({
          where: { id: teamId },
          select: {
            manager: {
              select: {
                id: true,
                email: true,
                displayName: true,
                isAdmin: true,
                permissions: true,
              },
            },
          },
        })
      : null;
    if (!team?.manager) {
      throw new BadRequestException(
        'Le suivi rapide est impossible : l’équipe de cette tâche n’a pas de gestionnaire.',
      );
    }
    return team.manager;
  }
}

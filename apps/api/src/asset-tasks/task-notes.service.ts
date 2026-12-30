import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AssetHistoryAction, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/permissions';
import {
  FileStorageService,
  type StoredFile,
  type UploadedFile,
} from '../attachments/file-storage.service';
import { CreateTaskNoteDto } from './dto/create-task-note.dto';
import { TaskAccess, type TaskRef } from './task-access';

const NOTE_INCLUDE = {
  author: { select: { id: true, email: true, displayName: true } },
  attachments: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.TaskNoteInclude;

const MAX_FILES_PER_NOTE = 10;

/**
 * Execution notes on a task. Visibility and write rights follow the task's
 * own rules (TaskAccess): whoever may read it reads them, whoever may act on it
 * writes; the author or whoever manages the task may delete. Every note is mirrored into
 * AssetHistory (TASK_NOTE_ADDED with the text in `notes`) so the asset's
 * timeline tells the whole story without a join.
 */
@Injectable()
export class TaskNotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorageService,
  ) {}

  async list(taskId: string, actor: AuthUser) {
    const task = await this.getTask(taskId);
    await this.assertCanSee(task, actor);
    return this.prisma.taskNote.findMany({
      where: { taskId },
      include: NOTE_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Files are written first; the note, its attachment rows and the history row
   * go in one transaction, and the files are removed if that fails.
   */
  async create(taskId: string, dto: CreateTaskNoteDto, files: UploadedFile[], actor: AuthUser) {
    const task = await this.getTask(taskId);
    await this.assertCanAct(task, actor);
    if (!task.active) {
      throw new BadRequestException('Cette tâche a été retirée; impossible d’y ajouter des notes.');
    }
    const body = dto.body?.trim() || null;
    if (!body && files.length === 0) {
      throw new BadRequestException('Une note doit contenir du texte ou au moins un fichier.');
    }
    if (files.length > MAX_FILES_PER_NOTE) {
      throw new BadRequestException(`Maximum ${MAX_FILES_PER_NOTE} fichiers par note.`);
    }
    // Validate everything before writing anything so a bad 3rd file doesn't leave two orphans.
    for (const f of files) this.storage.validate(f);

    const stored: StoredFile[] = [];
    try {
      for (const f of files) stored.push(await this.storage.save(f, `tasks/${taskId}`));
      return await this.prisma.$transaction(async (tx) => {
        const note = await tx.taskNote.create({
          data: {
            taskId,
            authorId: actor.id,
            body,
            attachments: { create: stored },
          },
          include: NOTE_INCLUDE,
        });
        await tx.assetHistory.create({
          data: {
            assetId: task.assetId,
            taskId,
            actorId: actor.id,
            action: AssetHistoryAction.TASK_NOTE_ADDED,
            notes: body,
            changes: stored.length
              ? { attachments: { from: null, to: describeFiles(stored.map((s) => s.mimeType)) } }
              : {},
          },
        });
        return note;
      });
    } catch (e) {
      await Promise.all(stored.map((s) => this.storage.remove(s.storageKey)));
      throw e;
    }
  }

  async open(taskId: string, noteId: string, fileId: string, actor: AuthUser) {
    const task = await this.getTask(taskId);
    await this.assertCanSee(task, actor);
    const row = await this.prisma.taskNoteAttachment.findFirst({
      where: { id: fileId, noteId, note: { taskId } },
    });
    if (!row) throw new NotFoundException(`Fichier ${fileId} introuvable.`);
    return { row, stream: this.storage.open(row.storageKey) };
  }

  async remove(taskId: string, noteId: string, actor: AuthUser): Promise<{ id: string }> {
    const task = await this.getTask(taskId);
    const note = await this.prisma.taskNote.findFirst({
      where: { id: noteId, taskId },
      include: { attachments: true },
    });
    if (!note) throw new NotFoundException(`Note ${noteId} introuvable.`);
    const access = await TaskAccess.load(this.prisma, actor);
    const isAuthor = note.authorId === actor.id && access.canEnter;
    if (!isAuthor && !access.canManage(task)) {
      throw new ForbiddenException('Seul l’auteur de la note (ou un gestionnaire) peut la retirer.');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.taskNote.delete({ where: { id: noteId } });
      await tx.assetHistory.create({
        data: {
          assetId: task.assetId,
          taskId,
          actorId: actor.id,
          action: AssetHistoryAction.TASK_NOTE_REMOVED,
          notes: note.body,
          changes: {},
        },
      });
    });
    await Promise.all(note.attachments.map((a) => this.storage.remove(a.storageKey)));
    return { id: noteId };
  }

  private async getTask(id: string) {
    const task = await this.prisma.assetTask.findUnique({
      where: { id },
      include: { asset: { select: { teamId: true } } },
    });
    if (!task) throw new NotFoundException(`Tâche ${id} introuvable.`);
    return task;
  }

  private async assertCanAct(task: TaskRef, actor: AuthUser): Promise<void> {
    if ((await TaskAccess.load(this.prisma, actor)).canAct(task)) return;
    throw new ForbiddenException('Vous ne pouvez pas ajouter de notes à cette tâche.');
  }

  private async assertCanSee(task: TaskRef, actor: AuthUser): Promise<void> {
    if ((await TaskAccess.load(this.prisma, actor)).canRead(task)) return;
    throw new ForbiddenException('Vous ne pouvez pas consulter cette tâche.');
  }
}

/** "2 photos, 1 mémo vocal" — French summary for the history row. */
function describeFiles(mimes: string[]): string {
  let photos = 0;
  let audio = 0;
  let other = 0;
  for (const m of mimes) {
    if (m.startsWith('image/')) photos++;
    else if (m.startsWith('audio/')) audio++;
    else other++;
  }
  const parts: string[] = [];
  if (photos) parts.push(`${photos} photo${photos > 1 ? 's' : ''}`);
  if (audio) parts.push(`${audio} mémo${audio > 1 ? 's' : ''} vocal${audio > 1 ? 'aux' : ''}`);
  if (other) parts.push(`${other} fichier${other > 1 ? 's' : ''}`);
  return parts.join(', ');
}

import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AssetHistoryAction, Prisma, SoftwareHistoryAction } from '@prisma/client';

import type { AuthUser } from '@abritek/toast-shared';

import { PrismaService } from '../../shared/infrastructure/database/prisma.service';
import { FileStorage, type UploadedFile } from './ports/file-storage.port';

const ATTACHMENT_INCLUDE = {
  uploadedBy: { select: { id: true, email: true, displayName: true } },
} satisfies Prisma.AssetAttachmentInclude;

/** Which record the attachment hangs off. Exactly one id is set on the row. */
export type AttachmentOwner = { kind: 'physical'; id: string } | { kind: 'software'; id: string };

@Injectable()
export class AttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FileStorage) private readonly storage: FileStorage,
  ) {}

  async list(owner: AttachmentOwner) {
    await this.assertOwnerExists(owner);
    return this.prisma.assetAttachment.findMany({
      where: this.ownerWhere(owner),
      include: ATTACHMENT_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Persist the bytes first, then the row + audit in one transaction. If the
   * DB write fails we remove the orphaned file so disk and DB stay in sync.
   */
  async upload(owner: AttachmentOwner, file: UploadedFile | undefined, actor: AuthUser) {
    await this.assertOwnerExists(owner);
    if (!file) throw new BadRequestException('Aucun fichier reçu (champ « file »).');
    const stored = await this.storage.save(file, this.subdir(owner));

    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.assetAttachment.create({
          data: { ...this.ownerWhere(owner), ...stored, uploadedById: actor.id },
          include: ATTACHMENT_INCLUDE,
        });
        await this.audit(tx, owner, actor, 'ADDED', stored.fileName);
        return row;
      });
    } catch (e) {
      await this.storage.remove(stored.storageKey);
      throw e;
    }
  }

  /** Returns the stream + metadata; the controller sets the headers. */
  async open(owner: AttachmentOwner, attachmentId: string) {
    const row = await this.get(owner, attachmentId);
    return { row, stream: this.storage.open(row.storageKey) };
  }

  /** DB row + audit first (transactional), then best-effort file removal. */
  async remove(
    owner: AttachmentOwner,
    attachmentId: string,
    actor: AuthUser,
  ): Promise<{ id: string }> {
    const row = await this.get(owner, attachmentId);
    await this.prisma.$transaction(async (tx) => {
      await tx.assetAttachment.delete({ where: { id: row.id } });
      await this.audit(tx, owner, actor, 'REMOVED', row.fileName);
    });
    await this.storage.remove(row.storageKey);
    return { id: row.id };
  }

  private ownerWhere(owner: AttachmentOwner): { assetId?: string; softwareAssetId?: string } {
    return owner.kind === 'physical' ? { assetId: owner.id } : { softwareAssetId: owner.id };
  }

  private subdir(owner: AttachmentOwner): string {
    return owner.kind === 'physical' ? owner.id : `software/${owner.id}`;
  }

  private async audit(
    tx: Prisma.TransactionClient,
    owner: AttachmentOwner,
    actor: AuthUser,
    what: 'ADDED' | 'REMOVED',
    fileName: string,
  ) {
    const changes =
      what === 'ADDED'
        ? { fileName: { from: null, to: fileName } }
        : { fileName: { from: fileName, to: null } };
    if (owner.kind === 'physical') {
      await tx.assetHistory.create({
        data: {
          assetId: owner.id,
          actorId: actor.id,
          action:
            what === 'ADDED'
              ? AssetHistoryAction.ATTACHMENT_ADDED
              : AssetHistoryAction.ATTACHMENT_REMOVED,
          changes,
        },
      });
    } else {
      await tx.softwareAssetHistory.create({
        data: {
          softwareAssetId: owner.id,
          actorId: actor.id,
          action:
            what === 'ADDED'
              ? SoftwareHistoryAction.ATTACHMENT_ADDED
              : SoftwareHistoryAction.ATTACHMENT_REMOVED,
          changes,
        },
      });
    }
  }

  private async get(owner: AttachmentOwner, attachmentId: string) {
    const row = await this.prisma.assetAttachment.findFirst({
      where: { id: attachmentId, ...this.ownerWhere(owner) },
      include: ATTACHMENT_INCLUDE,
    });
    if (!row) throw new NotFoundException(`Pièce jointe ${attachmentId} introuvable.`);
    return row;
  }

  private async assertOwnerExists(owner: AttachmentOwner): Promise<void> {
    const found =
      owner.kind === 'physical'
        ? await this.prisma.physicalAsset.findUnique({
            where: { id: owner.id },
            select: { id: true },
          })
        : await this.prisma.softwareAsset.findUnique({
            where: { id: owner.id },
            select: { id: true },
          });
    if (!found) {
      throw new NotFoundException(
        owner.kind === 'physical'
          ? `Actif ${owner.id} introuvable.`
          : `Actif logiciel ${owner.id} introuvable.`,
      );
    }
  }
}

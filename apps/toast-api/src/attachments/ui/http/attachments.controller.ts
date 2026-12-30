import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Permission } from '@prisma/client';
import type { Response } from 'express';

import type { AuthUser } from '@abritek/toast-shared';

import { CurrentUser } from '../../../shared/ui/http/current-user.decorator';
import { RequirePermission } from '../../../shared/ui/http/permissions.decorator';
import { AttachmentsService, type AttachmentOwner } from '../../application/attachments.service';

const UPLOAD = FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } });

function stream(
  res: Response,
  row: { mimeType: string; sizeBytes: number; fileName: string },
  body: NodeJS.ReadableStream & { on: (ev: 'error', cb: () => void) => unknown },
) {
  const inline = res.req.query.inline === '1';
  res.setHeader('Content-Type', row.mimeType);
  res.setHeader('Content-Length', String(row.sizeBytes));
  res.setHeader(
    'Content-Disposition',
    `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(row.fileName)}`,
  );
  res.setHeader('Cache-Control', 'private, no-store');
  body.on('error', () => {
    if (!res.headersSent) res.status(404);
    res.end();
  });
  body.pipe(res);
}

/** Attachments on a PhysicalAsset. */
@Controller('assets/:assetId/attachments')
export class AttachmentsController {
  constructor(private readonly svc: AttachmentsService) {}

  private owner(assetId: string): AttachmentOwner {
    return { kind: 'physical', id: assetId };
  }

  @Get()
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  list(@Param('assetId', new ParseUUIDPipe()) assetId: string) {
    return this.svc.list(this.owner(assetId));
  }

  /** multipart/form-data with a single `file` field. Kept in memory, then written by the service. */
  @Post()
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  @UseInterceptors(UPLOAD)
  upload(
    @Param('assetId', new ParseUUIDPipe()) assetId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.upload(this.owner(assetId), file, actor);
  }

  /** Streams the file. `?inline=1` lets the browser display PDFs/images instead of saving. */
  @Get(':attachmentId/download')
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  async download(
    @Param('assetId', new ParseUUIDPipe()) assetId: string,
    @Param('attachmentId', new ParseUUIDPipe()) attachmentId: string,
    @Res() res: Response,
  ) {
    const { row, stream: body } = await this.svc.open(this.owner(assetId), attachmentId);
    stream(res, row, body);
  }

  @Delete(':attachmentId')
  @HttpCode(200)
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  remove(
    @Param('assetId', new ParseUUIDPipe()) assetId: string,
    @Param('attachmentId', new ParseUUIDPipe()) attachmentId: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.remove(this.owner(assetId), attachmentId, actor);
  }
}

/** Same endpoints for a SoftwareAsset (licence PDFs, invoices, keys). */
@Controller('software-assets/:softwareAssetId/attachments')
export class SoftwareAttachmentsController {
  constructor(private readonly svc: AttachmentsService) {}

  private owner(id: string): AttachmentOwner {
    return { kind: 'software', id };
  }

  @Get()
  @RequirePermission(Permission.SOFTWARE_ASSET_READ)
  list(@Param('softwareAssetId', new ParseUUIDPipe()) id: string) {
    return this.svc.list(this.owner(id));
  }

  @Post()
  @RequirePermission(Permission.SOFTWARE_ASSET_MANAGE)
  @UseInterceptors(UPLOAD)
  upload(
    @Param('softwareAssetId', new ParseUUIDPipe()) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.upload(this.owner(id), file, actor);
  }

  @Get(':attachmentId/download')
  @RequirePermission(Permission.SOFTWARE_ASSET_READ)
  async download(
    @Param('softwareAssetId', new ParseUUIDPipe()) id: string,
    @Param('attachmentId', new ParseUUIDPipe()) attachmentId: string,
    @Res() res: Response,
  ) {
    const { row, stream: body } = await this.svc.open(this.owner(id), attachmentId);
    stream(res, row, body);
  }

  @Delete(':attachmentId')
  @HttpCode(200)
  @RequirePermission(Permission.SOFTWARE_ASSET_MANAGE)
  remove(
    @Param('softwareAssetId', new ParseUUIDPipe()) id: string,
    @Param('attachmentId', new ParseUUIDPipe()) attachmentId: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.remove(this.owner(id), attachmentId, actor);
  }
}

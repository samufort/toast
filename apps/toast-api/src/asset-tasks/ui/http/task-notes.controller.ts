import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';

import type { AuthUser } from '@abritek/toast-shared';

import { CurrentUser } from '../../../shared/ui/http/current-user.decorator';
import { TaskNotesService } from '../../application/task-notes.service';
import { CreateTaskNoteBody } from './create-task-note.body';

/** Rights follow the task (see TaskAccess); the service checks them on every route. */
@Controller('asset-tasks/:taskId/notes')
export class TaskNotesController {
  constructor(private readonly svc: TaskNotesService) {}

  @Get()
  list(@Param('taskId', new ParseUUIDPipe()) taskId: string, @CurrentUser() actor: AuthUser) {
    return this.svc.list(taskId, actor);
  }

  /** multipart/form-data: optional `body` text + up to 10 `files`. */
  @Post()
  @UseInterceptors(FilesInterceptor('files', 10, { limits: { fileSize: 50 * 1024 * 1024 } }))
  create(
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Body() dto: CreateTaskNoteBody,
    @UploadedFiles() files: Express.Multer.File[] | undefined,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.create(taskId, dto, files ?? [], actor);
  }

  @Get(':noteId/files/:fileId/download')
  async download(
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Param('noteId', new ParseUUIDPipe()) noteId: string,
    @Param('fileId', new ParseUUIDPipe()) fileId: string,
    @CurrentUser() actor: AuthUser,
    @Res() res: Response,
  ) {
    const { row, stream } = await this.svc.open(taskId, noteId, fileId, actor);
    const inline = res.req.query.inline === '1';
    res.setHeader('Content-Type', row.mimeType);
    res.setHeader('Content-Length', String(row.sizeBytes));
    res.setHeader(
      'Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(row.fileName)}`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    stream.on('error', () => {
      if (!res.headersSent) res.status(404);
      res.end();
    });
    stream.pipe(res);
  }

  @Delete(':noteId')
  @HttpCode(200)
  remove(
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Param('noteId', new ParseUUIDPipe()) noteId: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.remove(taskId, noteId, actor);
  }
}

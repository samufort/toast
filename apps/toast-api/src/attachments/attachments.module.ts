import { Module } from '@nestjs/common';
import { AttachmentsController, SoftwareAttachmentsController } from './ui/http/attachments.controller';
import { AttachmentsService } from './application/attachments.service';
import { FileStorage } from './application/ports/file-storage.port';
import { LocalDiskFileStorage } from './infrastructure/file.local-disk.storage';

@Module({
  controllers: [AttachmentsController, SoftwareAttachmentsController],
  providers: [AttachmentsService, { provide: FileStorage, useClass: LocalDiskFileStorage }],
  exports: [FileStorage],
})
export class AttachmentsModule {}

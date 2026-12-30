import { Module } from '@nestjs/common';
import { AttachmentsController, SoftwareAttachmentsController } from './ui/http/attachments.controller';
import { AttachmentsService } from './application/attachments.service';
import { FileStorageService } from './infrastructure/file.local-disk.storage';

@Module({
  controllers: [AttachmentsController, SoftwareAttachmentsController],
  providers: [AttachmentsService, FileStorageService],
  exports: [FileStorageService],
})
export class AttachmentsModule {}

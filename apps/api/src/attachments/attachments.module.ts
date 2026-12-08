import { Module } from '@nestjs/common';
import { AttachmentsController, SoftwareAttachmentsController } from './attachments.controller';
import { AttachmentsService } from './attachments.service';
import { FileStorageService } from './file-storage.service';

@Module({
  controllers: [AttachmentsController, SoftwareAttachmentsController],
  providers: [AttachmentsService, FileStorageService],
  exports: [FileStorageService],
})
export class AttachmentsModule {}

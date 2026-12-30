import { Module } from '@nestjs/common';
import { AttachmentsModule } from '../attachments/attachments.module';
import { MailModule } from '../mail/mail.module';
import { AssetTasksController } from './asset-tasks.controller';
import { AssetTasksService } from './asset-tasks.service';
import { FollowUpService } from './follow-up.service';
import { TaskNotesController } from './task-notes.controller';
import { TaskNotesService } from './task-notes.service';

@Module({
  imports: [AttachmentsModule, MailModule],
  controllers: [AssetTasksController, TaskNotesController],
  providers: [AssetTasksService, FollowUpService, TaskNotesService],
  exports: [AssetTasksService],
})
export class AssetTasksModule {}

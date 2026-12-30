import { Module } from '@nestjs/common';

import { AttachmentsModule } from '../attachments';
import { MailModule } from '../mail';
import { AssetTasksService } from './application/asset-tasks.service';
import { FollowUpService } from './application/follow-up.service';
import { TaskNotesService } from './application/task-notes.service';
import { AssetTasksController } from './ui/http/asset-tasks.controller';
import { TaskNotesController } from './ui/http/task-notes.controller';

@Module({
  imports: [AttachmentsModule, MailModule],
  controllers: [AssetTasksController, TaskNotesController],
  providers: [AssetTasksService, FollowUpService, TaskNotesService],
  exports: [AssetTasksService],
})
export class AssetTasksModule {}

import { Module } from '@nestjs/common';

import { AttachmentsModule } from '../attachments';
import { AssetTasksService } from './application/asset-tasks.service';
import { TaskNotesService } from './application/task-notes.service';
import { AssetTasksController } from './ui/http/asset-tasks.controller';
import { TaskNotesController } from './ui/http/task-notes.controller';

@Module({
  imports: [AttachmentsModule],
  controllers: [AssetTasksController, TaskNotesController],
  providers: [AssetTasksService, TaskNotesService],
  exports: [AssetTasksService],
})
export class AssetTasksModule {}

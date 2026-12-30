import { Module } from '@nestjs/common';
import { AttachmentsModule } from '../attachments';
import { AssetTasksController } from './ui/http/asset-tasks.controller';
import { AssetTasksService } from './application/asset-tasks.service';
import { TaskNotesController } from './ui/http/task-notes.controller';
import { TaskNotesService } from './application/task-notes.service';

@Module({
  imports: [AttachmentsModule],
  controllers: [AssetTasksController, TaskNotesController],
  providers: [AssetTasksService, TaskNotesService],
  exports: [AssetTasksService],
})
export class AssetTasksModule {}

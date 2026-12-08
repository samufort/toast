import { Module } from '@nestjs/common';
import { AttachmentsModule } from '../attachments/attachments.module';
import { AssetTasksController } from './asset-tasks.controller';
import { AssetTasksService } from './asset-tasks.service';
import { TaskNotesController } from './task-notes.controller';
import { TaskNotesService } from './task-notes.service';

@Module({
  imports: [AttachmentsModule],
  controllers: [AssetTasksController, TaskNotesController],
  providers: [AssetTasksService, TaskNotesService],
  exports: [AssetTasksService],
})
export class AssetTasksModule {}

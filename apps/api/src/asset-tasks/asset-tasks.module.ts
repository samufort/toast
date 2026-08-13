import { Module } from '@nestjs/common';
import { AssetTasksController } from './asset-tasks.controller';
import { AssetTasksService } from './asset-tasks.service';

@Module({
  controllers: [AssetTasksController],
  providers: [AssetTasksService],
  exports: [AssetTasksService],
})
export class AssetTasksModule {}

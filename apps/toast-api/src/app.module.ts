import { Module } from '@nestjs/common';

import { AssetTasksModule } from './asset-tasks';
import { AssetTypesModule } from './asset-types';
import { AssetsModule } from './assets';
import { AttachmentsModule } from './attachments';
import { AuthModule } from './auth';
import { DashboardModule } from './dashboard';
import { SharedModule } from './shared/shared.module';
import { SoftwareModule } from './software';
import { TeamsModule } from './teams';
import { UsersModule } from './users';

@Module({
  imports: [
    SharedModule,
    AuthModule,
    UsersModule,
    AssetsModule,
    AttachmentsModule,
    SoftwareModule,
    DashboardModule,
    AssetTypesModule,
    AssetTasksModule,
    TeamsModule,
  ],
})
export class AppModule {}

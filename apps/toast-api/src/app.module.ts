import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './shared/shared.module';
import { HealthModule } from './health/health.module';
import { AssetsModule } from './assets';
import { AttachmentsModule } from './attachments';
import { SoftwareModule } from './software';
import { DashboardModule } from './dashboard';
import { AssetTasksModule } from './asset-tasks';
import { AssetTypesModule } from './asset-types';
import { AuthModule } from './auth';
import { TeamsModule } from './teams';
import { UsersModule } from './users';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    UsersModule,
    HealthModule,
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

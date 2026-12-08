import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { AssetsModule } from './assets/assets.module';
import { AttachmentsModule } from './attachments/attachments.module';
import { SoftwareModule } from './software/software.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { AssetTasksModule } from './asset-tasks/asset-tasks.module';
import { AssetTypesModule } from './asset-types/asset-types.module';
import { AuthModule } from './auth/auth.module';
import { TeamsModule } from './teams/teams.module';
import { UsersModule } from './users/users.module';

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

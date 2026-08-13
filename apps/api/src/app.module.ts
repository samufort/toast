import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { AssetsModule } from './assets/assets.module';
import { AssetTasksModule } from './asset-tasks/asset-tasks.module';
import { AssetTypesModule } from './asset-types/asset-types.module';
import { AuthModule } from './auth/auth.module';
import { TeamsModule } from './teams/teams.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    UsersModule,
    HealthModule,
    AssetsModule,
    AssetTypesModule,
    AssetTasksModule,
    TeamsModule,
  ],
})
export class AppModule {}

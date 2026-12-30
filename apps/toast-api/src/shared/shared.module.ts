import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';

import { PrismaService } from './infrastructure/database/prisma.service';
import { HealthController } from './infrastructure/http/health.controller';
import { HealthService } from './infrastructure/http/health.service';

@Global()
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), ScheduleModule.forRoot()],
  controllers: [HealthController],
  providers: [PrismaService, HealthService],
  exports: [PrismaService],
})
export class SharedModule {}

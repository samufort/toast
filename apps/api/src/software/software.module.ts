import { Module } from '@nestjs/common';
import { RenewalScheduler } from './renewal.scheduler';
import { TeamsModule } from '../teams/teams.module';
import { SoftwareByAssetController, SoftwareController } from './software.controller';
import { SoftwareService } from './software.service';

@Module({
  imports: [TeamsModule],
  controllers: [SoftwareController, SoftwareByAssetController],
  providers: [SoftwareService, RenewalScheduler],
})
export class SoftwareModule {}

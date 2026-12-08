import { Module } from '@nestjs/common';
import { RenewalScheduler } from './renewal.scheduler';
import { SoftwareByAssetController, SoftwareController } from './software.controller';
import { SoftwareService } from './software.service';

@Module({
  controllers: [SoftwareController, SoftwareByAssetController],
  providers: [SoftwareService, RenewalScheduler],
})
export class SoftwareModule {}

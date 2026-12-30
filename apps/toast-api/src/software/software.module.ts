import { Module } from '@nestjs/common';
import { RenewalCron } from './ui/scheduling/renewal.cron';
import { SoftwareByAssetController, SoftwareController } from './ui/http/software.controller';
import { SoftwareService } from './application/software.service';

@Module({
  controllers: [SoftwareController, SoftwareByAssetController],
  providers: [SoftwareService, RenewalCron],
})
export class SoftwareModule {}

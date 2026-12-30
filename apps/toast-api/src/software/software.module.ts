import { Module } from '@nestjs/common';

import { TeamsModule } from '../teams';
import { SoftwareService } from './application/software.service';
import { SoftwareByAssetController, SoftwareController } from './ui/http/software.controller';
import { RenewalCron } from './ui/scheduling/renewal.cron';

@Module({
  imports: [TeamsModule],
  controllers: [SoftwareController, SoftwareByAssetController],
  providers: [SoftwareService, RenewalCron],
})
export class SoftwareModule {}

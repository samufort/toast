import { Module } from '@nestjs/common';

import { TeamsService } from './application/teams.service';
import { TeamsController } from './ui/http/teams.controller';

@Module({
  controllers: [TeamsController],
  providers: [TeamsService],
  exports: [TeamsService],
})
export class TeamsModule {}

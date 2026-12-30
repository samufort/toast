import { Module } from '@nestjs/common';
import { TeamsController } from './ui/http/teams.controller';
import { TeamsService } from './application/teams.service';

@Module({
  controllers: [TeamsController],
  providers: [TeamsService],
  exports: [TeamsService],
})
export class TeamsModule {}

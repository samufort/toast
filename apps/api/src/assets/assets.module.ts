import { Module } from '@nestjs/common';
import { TeamsModule } from '../teams/teams.module';
import { AssetsController } from './assets.controller';
import { AssetsService } from './assets.service';

@Module({
  imports: [TeamsModule],
  controllers: [AssetsController],
  providers: [AssetsService],
})
export class AssetsModule {}

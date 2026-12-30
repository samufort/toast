import { Module } from '@nestjs/common';

import { TeamsModule } from '../teams';
import { AssetsService } from './application/assets.service';
import { AssetsController } from './ui/http/assets.controller';

@Module({
  imports: [TeamsModule],
  controllers: [AssetsController],
  providers: [AssetsService],
})
export class AssetsModule {}

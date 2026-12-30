import { Module } from '@nestjs/common';

import { AssetsService } from './application/assets.service';
import { AssetsController } from './ui/http/assets.controller';

@Module({
  controllers: [AssetsController],
  providers: [AssetsService],
})
export class AssetsModule {}

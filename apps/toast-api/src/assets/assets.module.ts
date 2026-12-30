import { Module } from '@nestjs/common';
import { AssetsController } from './ui/http/assets.controller';
import { AssetsService } from './application/assets.service';

@Module({
  controllers: [AssetsController],
  providers: [AssetsService],
})
export class AssetsModule {}

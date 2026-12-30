import { Module } from '@nestjs/common';
import { AssetTypesController } from './ui/http/asset-types.controller';
import { AssetTypesService } from './application/asset-types.service';

@Module({
  controllers: [AssetTypesController],
  providers: [AssetTypesService],
  exports: [AssetTypesService],
})
export class AssetTypesModule {}

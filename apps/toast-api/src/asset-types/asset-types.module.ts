import { Module } from '@nestjs/common';

import { AssetTypesService } from './application/asset-types.service';
import { AssetTypesController } from './ui/http/asset-types.controller';

@Module({
  controllers: [AssetTypesController],
  providers: [AssetTypesService],
  exports: [AssetTypesService],
})
export class AssetTypesModule {}

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Permission } from '@prisma/client';
import { RequirePermission } from '../auth/permissions.decorator';
import { AssetsService } from './assets.service';
import { CreateAssetDto } from './dto/create-asset.dto';
import { ListAssetsDto } from './dto/list-assets.dto';
import { UpdateAssetDto } from './dto/update-asset.dto';

@Controller('assets')
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get()
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  list(@Query() query: ListAssetsDto) {
    return this.assets.list(query);
  }

  @Get(':id')
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.assets.get(id);
  }

  @Post()
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  create(@Body() dto: CreateAssetDto) {
    return this.assets.create(dto);
  }

  @Patch(':id')
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAssetDto,
  ) {
    return this.assets.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(200)
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  deactivate(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.assets.deactivate(id);
  }

  @Post(':id/reactivate')
  @HttpCode(200)
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  reactivate(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.assets.reactivate(id);
  }
}

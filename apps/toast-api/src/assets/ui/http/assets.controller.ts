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
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { Permission } from '@prisma/client';
import { CurrentUser } from '../../../shared/ui/http/current-user.decorator';
import { RequirePermission } from '../../../shared/ui/http/permissions.decorator';
import { AssetsService } from '../../application/assets.service';
import { CreateAssetBody } from './create-asset.body';
import { ListAssetsQuery } from './list-assets.query';
import { UpdateAssetBody } from './update-asset.body';
import type { AuthUser } from '@abritek/toast-shared';

@Controller('assets')
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get()
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  list(@Query() query: ListAssetsQuery) {
    return this.assets.list(query);
  }

  /** Declared before `:id` so Express doesn't try to parse "export.csv" as a UUID. */
  @Get('export.csv')
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  async exportCsv(@Query() query: ListAssetsQuery, @Res() res: Response) {
    const csv = await this.assets.exportCsv(query);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="actifs-${stamp}.csv"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(csv);
  }

  @Get(':id')
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.assets.get(id);
  }

  @Get(':id/history')
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  history(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.assets.getHistory(id);
  }

  @Post()
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  create(@Body() dto: CreateAssetBody, @CurrentUser() actor: AuthUser) {
    return this.assets.create(dto, actor);
  }

  @Patch(':id')
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAssetBody,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.assets.update(id, dto, actor);
  }

  @Delete(':id')
  @HttpCode(200)
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  deactivate(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.assets.deactivate(id, actor);
  }

  @Post(':id/reactivate')
  @HttpCode(200)
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  reactivate(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.assets.reactivate(id, actor);
  }
}

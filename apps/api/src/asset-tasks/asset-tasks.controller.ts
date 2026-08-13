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
} from '@nestjs/common';
import { Permission } from '@prisma/client';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/permissions';
import { RequirePermission } from '../auth/permissions.decorator';
import { AssetTasksService } from './asset-tasks.service';
import { CreateAssetTaskDto } from './dto/create-asset-task.dto';
import { TransitionAssetTaskDto } from './dto/transition-asset-task.dto';
import { UpdateAssetTaskDto } from './dto/update-asset-task.dto';

@Controller()
export class AssetTasksController {
  constructor(private readonly svc: AssetTasksService) {}

  @Get('assets/:assetId/tasks')
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  list(@Param('assetId', new ParseUUIDPipe()) assetId: string) {
    return this.svc.listForAsset(assetId);
  }

  @Post('assets/:assetId/tasks')
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  create(
    @Param('assetId', new ParseUUIDPipe()) assetId: string,
    @Body() dto: CreateAssetTaskDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.create(assetId, dto, actor);
  }

  @Patch('asset-tasks/:id')
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAssetTaskDto,
  ) {
    return this.svc.update(id, dto);
  }

  @Delete('asset-tasks/:id')
  @HttpCode(200)
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  deactivate(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.svc.deactivate(id);
  }

  @Post('asset-tasks/:id/transition')
  @HttpCode(200)
  @RequirePermission(Permission.PHYSICAL_ASSET_MANAGE)
  transition(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: TransitionAssetTaskDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.transition(id, dto, actor);
  }

  @Get('asset-tasks/:id/history')
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  history(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.svc.listHistory(id);
  }
}

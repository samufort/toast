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
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/permissions';
import { RequirePermission } from '../auth/permissions.decorator';
import { AssetTasksService } from './asset-tasks.service';
import { AssignAssetTaskDto } from './dto/assign-asset-task.dto';
import { CreateAssetTaskDto } from './dto/create-asset-task.dto';
import { ListAssetTasksDto } from './dto/list-asset-tasks.dto';
import { ToggleChecklistItemDto } from './dto/toggle-checklist-item.dto';
import { TransitionAssetTaskDto } from './dto/transition-asset-task.dto';
import { UpdateAssetTaskDto } from './dto/update-asset-task.dto';

/**
 * Permission model:
 * - TASK_READ_OWN  → list (scoped to own), transition / tick actions on own, own history
 * - TASK_READ_ALL  → list everything
 * - TASK_ASSIGN    → assign, transition any task, pick assignees
 * - TASK_MANAGE    → create / edit / remove tasks
 * A team's manager and the members of a self-serve team add to that on its tasks,
 * so the routes below without a decorator are checked in the service (see TaskAccess).
 * Per-asset task reads stay on PHYSICAL_ASSET_READ (they live on the asset form).
 */
@Controller()
export class AssetTasksController {
  constructor(private readonly svc: AssetTasksService) {}

  /** Cross-asset list for the Tâches page (active tasks on active assets). */
  @Get('asset-tasks')
  listAll(@Query() filters: ListAssetTasksDto, @CurrentUser() actor: AuthUser) {
    return this.svc.list(filters, actor);
  }

  /** Users that can be assigned a task. */
  @Get('asset-tasks/assignees')
  listAssignees(@CurrentUser() actor: AuthUser) {
    return this.svc.listAssignees(actor);
  }

  @Get('assets/:assetId/tasks')
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  list(@Param('assetId', new ParseUUIDPipe()) assetId: string) {
    return this.svc.listForAsset(assetId);
  }

  @Post('assets/:assetId/tasks')
  create(
    @Param('assetId', new ParseUUIDPipe()) assetId: string,
    @Body() dto: CreateAssetTaskDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.create(assetId, dto, actor);
  }

  @Patch('asset-tasks/:id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAssetTaskDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.update(id, dto, actor);
  }

  @Patch('asset-tasks/:id/assign')
  assign(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AssignAssetTaskDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.assign(id, dto, actor);
  }

  @Delete('asset-tasks/:id')
  @HttpCode(200)
  deactivate(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() actor: AuthUser) {
    return this.svc.deactivate(id, actor);
  }

  @Post('asset-tasks/:id/transition')
  @HttpCode(200)
  transition(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: TransitionAssetTaskDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.transition(id, dto, actor);
  }

  /** Tick / untick one action of the task's checklist. */
  @Patch('asset-tasks/:id/checklist/:itemId')
  toggleChecklistItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: ToggleChecklistItemDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.toggleChecklistItem(id, itemId, dto.done, actor);
  }

  @Get('asset-tasks/:id/history')
  history(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() actor: AuthUser) {
    return this.svc.listHistory(id, actor);
  }
}

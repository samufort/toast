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
import { Permission } from '@prisma/client';
import type { Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/permissions';
import { RequirePermission } from '../auth/permissions.decorator';
import { AddInstallationDto } from './dto/add-installation.dto';
import { CreateSoftwareDto } from './dto/create-software.dto';
import { ListSoftwareDto } from './dto/list-software.dto';
import { UpdateInstallationDto } from './dto/update-installation.dto';
import { UpdateSoftwareDto } from './dto/update-software.dto';
import { SoftwareService } from './software.service';

@Controller('software-assets')
export class SoftwareController {
  constructor(private readonly svc: SoftwareService) {}

  @Get()
  @RequirePermission(Permission.SOFTWARE_ASSET_READ)
  list(@Query() q: ListSoftwareDto) {
    return this.svc.list(q);
  }

  /** Before `:id` so "export.csv" isn't parsed as a UUID. */
  @Get('export.csv')
  @RequirePermission(Permission.SOFTWARE_ASSET_READ)
  async exportCsv(@Query() q: ListSoftwareDto, @Res() res: Response) {
    const csv = await this.svc.exportCsv(q);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="logiciels-${new Date().toISOString().slice(0, 10)}.csv"`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(csv);
  }

  @Get(':id')
  @RequirePermission(Permission.SOFTWARE_ASSET_READ)
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.svc.get(id);
  }

  @Get(':id/history')
  @RequirePermission(Permission.SOFTWARE_ASSET_READ)
  history(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.svc.getHistory(id);
  }

  @Post()
  @RequirePermission(Permission.SOFTWARE_ASSET_MANAGE)
  create(@Body() dto: CreateSoftwareDto, @CurrentUser() actor: AuthUser) {
    return this.svc.create(dto, actor);
  }

  @Patch(':id')
  @RequirePermission(Permission.SOFTWARE_ASSET_MANAGE)
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateSoftwareDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.update(id, dto, actor);
  }

  @Delete(':id')
  @HttpCode(200)
  @RequirePermission(Permission.SOFTWARE_ASSET_MANAGE)
  deactivate(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() actor: AuthUser) {
    return this.svc.setActive(id, false, actor);
  }

  @Post(':id/reactivate')
  @HttpCode(200)
  @RequirePermission(Permission.SOFTWARE_ASSET_MANAGE)
  reactivate(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() actor: AuthUser) {
    return this.svc.setActive(id, true, actor);
  }

  /** Advance expiryDate by one contract term (manual renewal or acknowledging an automatic one). */
  @Post(':id/renew')
  @HttpCode(200)
  @RequirePermission(Permission.SOFTWARE_ASSET_MANAGE)
  renew(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() actor: AuthUser) {
    return this.svc.renew(id, actor);
  }

  @Get(':id/installations')
  @RequirePermission(Permission.SOFTWARE_ASSET_READ)
  installations(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.svc.listInstallations(id);
  }

  @Post(':id/installations')
  @RequirePermission(Permission.SOFTWARE_ASSET_MANAGE)
  addInstallation(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddInstallationDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.addInstallation(id, dto, actor);
  }

  @Patch(':id/installations/:installationId')
  @RequirePermission(Permission.SOFTWARE_ASSET_MANAGE)
  updateInstallation(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('installationId', new ParseUUIDPipe()) installationId: string,
    @Body() dto: UpdateInstallationDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.updateInstallation(id, installationId, dto, actor);
  }

  @Delete(':id/installations/:installationId')
  @HttpCode(200)
  @RequirePermission(Permission.SOFTWARE_ASSET_MANAGE)
  removeInstallation(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('installationId', new ParseUUIDPipe()) installationId: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.svc.removeInstallation(id, installationId, actor);
  }
}

/** Reverse lookup, lives on the physical asset's URL space. */
@Controller('assets/:assetId/software')
export class SoftwareByAssetController {
  constructor(private readonly svc: SoftwareService) {}

  @Get()
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  list(@Param('assetId', new ParseUUIDPipe()) assetId: string) {
    return this.svc.listForPhysicalAsset(assetId);
  }
}

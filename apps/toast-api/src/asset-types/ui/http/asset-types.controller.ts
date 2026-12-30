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
import { RequirePermission } from '../../../shared/ui/http/permissions.decorator';
import { AssetTypesService } from '../../application/asset-types.service';
import { CreateAssetTypeBody } from './create-asset-type.body';
import { CreateFieldDefBody } from './create-field-def.body';
import { CreateTaskTemplateBody } from './create-task-template.body';
import { UpdateAssetTypeBody } from './update-asset-type.body';
import { UpdateFieldDefBody } from './update-field-def.body';
import { UpdateTaskTemplateBody } from './update-task-template.body';

@Controller('asset-types')
export class AssetTypesController {
  constructor(private readonly svc: AssetTypesService) {}

  // ---- Types ----

  /** Anyone who can read assets needs the types to render forms / filters / history. */
  @Get()
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  listTypes() {
    return this.svc.listTypes();
  }

  @Post()
  @RequirePermission(Permission.ASSET_TYPE_MANAGE)
  createType(@Body() dto: CreateAssetTypeBody) {
    return this.svc.createType(dto);
  }

  @Patch(':id')
  @RequirePermission(Permission.ASSET_TYPE_MANAGE)
  updateType(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAssetTypeBody,
  ) {
    return this.svc.updateType(id, dto);
  }

  @Delete(':id')
  @HttpCode(200)
  @RequirePermission(Permission.ASSET_TYPE_MANAGE)
  deleteType(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.svc.deleteType(id);
  }

  // ---- Field defs ----

  @Get(':id/fields')
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  listFields(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.svc.listFields(id);
  }

  @Post('fields')
  @RequirePermission(Permission.ASSET_TYPE_MANAGE)
  createField(@Body() dto: CreateFieldDefBody) {
    return this.svc.createField(dto);
  }

  @Patch('fields/:id')
  @RequirePermission(Permission.ASSET_TYPE_MANAGE)
  updateField(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateFieldDefBody,
  ) {
    return this.svc.updateField(id, dto);
  }

  @Delete('fields/:id')
  @HttpCode(200)
  @RequirePermission(Permission.ASSET_TYPE_MANAGE)
  removeField(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.svc.removeField(id);
  }

  // ---- Task templates ----

  /** Anyone who can read assets needs templates to render suggestions on the asset form. */
  @Get(':id/task-templates')
  @RequirePermission(Permission.PHYSICAL_ASSET_READ)
  listTemplates(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.svc.listTemplates(id);
  }

  @Post(':id/task-templates')
  @RequirePermission(Permission.ASSET_TYPE_MANAGE)
  createTemplate(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateTaskTemplateBody,
  ) {
    return this.svc.createTemplate(id, dto);
  }

  @Patch('task-templates/:id')
  @RequirePermission(Permission.ASSET_TYPE_MANAGE)
  updateTemplate(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTaskTemplateBody,
  ) {
    return this.svc.updateTemplate(id, dto);
  }

  @Delete('task-templates/:id')
  @HttpCode(200)
  @RequirePermission(Permission.ASSET_TYPE_MANAGE)
  removeTemplate(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.svc.removeTemplate(id);
  }
}

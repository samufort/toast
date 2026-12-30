import { AssetFieldKind } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import type { FieldDefOption, FieldDefUpdatePayload } from '@abritek/toast-shared';

export class UpdateFieldDefBody implements FieldDefUpdatePayload {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  label?: string;

  @IsOptional()
  @IsEnum(AssetFieldKind)
  kind?: AssetFieldKind;

  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @IsOptional()
  @IsArray()
  options?: FieldDefOption[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  order?: number;
}

import { AssetFieldKind } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import type { FieldDefOption, FieldDefPayload } from '@abritek/toast-shared';

export class CreateFieldDefBody implements FieldDefPayload {
  @IsUUID()
  assetTypeId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(48)
  key!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  label!: string;

  @IsEnum(AssetFieldKind)
  kind!: AssetFieldKind;

  @IsOptional()
  @IsBoolean()
  required?: boolean;

  /** Required for kind=SELECT, ignored otherwise. Array of `{ value, label }`. */
  @IsOptional()
  @IsArray()
  options?: FieldDefOption[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  order?: number;
}

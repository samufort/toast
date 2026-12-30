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
import { AssetFieldKind } from '@prisma/client';

export class CreateFieldDefBody {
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
  options?: unknown[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  order?: number;
}

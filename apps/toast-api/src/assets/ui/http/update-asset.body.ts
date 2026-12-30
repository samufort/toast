import { OwnerType, Sector } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

import type { AssetUpdatePayload } from '@abritek/toast-shared';

export class UpdateAssetBody implements AssetUpdatePayload {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  identifier?: string;

  @IsOptional()
  @IsUUID()
  typeId?: string;

  /** An asset can change team but not lose it, hence no IsOptional (it lets null through). */
  @ValidateIf((_, value) => value !== undefined)
  @IsUUID()
  teamId?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  brand?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  model?: string;

  @IsOptional()
  @IsDateString()
  purchaseDate?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  supplier?: string;

  @IsOptional()
  @IsInt()
  @IsPositive()
  @Type(() => Number)
  priceCents?: number;

  @IsOptional()
  @IsEnum(OwnerType)
  ownerType?: OwnerType;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  ownerEmployee?: string | null;

  @IsOptional()
  @IsEnum(Sector)
  ownerSector?: Sector | null;

  @IsOptional()
  @IsDateString()
  warrantyEndDate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  prextraInvoice?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  serialNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  label?: string | null;

  @IsOptional()
  @IsObject()
  customFields?: Record<string, string | number | boolean | null>;
}

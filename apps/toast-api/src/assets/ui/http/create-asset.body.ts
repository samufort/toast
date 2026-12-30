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
} from 'class-validator';

import type { AssetPayload } from '@abritek/toast-shared';

export class CreateAssetBody implements AssetPayload {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  identifier!: string;

  @IsUUID()
  typeId!: string;

  @IsUUID()
  teamId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  brand!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  model!: string;

  @IsDateString()
  purchaseDate!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  supplier!: string;

  @IsInt()
  @IsPositive()
  @Type(() => Number)
  priceCents!: number;

  @IsEnum(OwnerType)
  ownerType!: OwnerType;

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

  /** Validated server-side against AssetTypeFieldDef rows for this asset type. */
  @IsOptional()
  @IsObject()
  customFields?: Record<string, string | number | boolean | null>;
}

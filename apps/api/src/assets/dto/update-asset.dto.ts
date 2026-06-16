import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { AssetType, CameraUsage, OwnerType, Sector } from '@prisma/client';

export class UpdateAssetDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(64)
  identifier?: string;

  @IsOptional() @IsEnum(AssetType)
  type?: AssetType;

  @IsOptional() @IsString() @MinLength(1) @MaxLength(128)
  brand?: string;

  @IsOptional() @IsString() @MinLength(1) @MaxLength(128)
  model?: string;

  @IsOptional() @IsDateString()
  purchaseDate?: string;

  @IsOptional() @IsString() @MinLength(1) @MaxLength(128)
  supplier?: string;

  @IsOptional() @IsInt() @IsPositive() @Type(() => Number)
  priceCents?: number;

  @IsOptional() @IsEnum(OwnerType)
  ownerType?: OwnerType;

  @IsOptional() @IsString() @MaxLength(128)
  ownerEmployee?: string | null;

  @IsOptional() @IsEnum(Sector)
  ownerSector?: Sector | null;

  @IsOptional() @IsDateString()
  warrantyEndDate?: string | null;

  @IsOptional() @IsString() @MaxLength(64)
  prextraInvoice?: string | null;

  @IsOptional() @IsString() @MaxLength(128)
  serialNumber?: string | null;

  @IsOptional() @IsString() @MaxLength(128)
  label?: string | null;

  @IsOptional() @IsBoolean()
  monitorTouch?: boolean | null;

  @IsOptional() @IsBoolean()
  phoneFactory?: boolean | null;

  @IsOptional() @IsEnum(CameraUsage)
  cameraUsage?: CameraUsage | null;

  @IsOptional() @IsInt() @IsPositive() @Type(() => Number)
  securityDoor?: number | null;
}

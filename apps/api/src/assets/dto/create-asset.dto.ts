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

export class CreateAssetDto {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  identifier!: string;

  @IsEnum(AssetType)
  type!: AssetType;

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

  @IsOptional()
  @IsBoolean()
  monitorTouch?: boolean | null;

  @IsOptional()
  @IsBoolean()
  phoneFactory?: boolean | null;

  @IsOptional()
  @IsEnum(CameraUsage)
  cameraUsage?: CameraUsage | null;

  @IsOptional()
  @IsInt()
  @IsPositive()
  @Type(() => Number)
  securityDoor?: number | null;
}

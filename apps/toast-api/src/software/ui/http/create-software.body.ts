import {
  BillingPeriod,
  LicenseType,
  OwnerType,
  RecurrenceUnit,
  Sector,
  SoftwareCategory,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import type { SoftwarePayload } from '@abritek/toast-shared';

export class CreateSoftwareBody implements SoftwarePayload {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  name!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  publisher!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  version?: string | null;

  @IsUUID()
  teamId!: string;

  @IsEnum(SoftwareCategory)
  category!: SoftwareCategory;

  @IsEnum(LicenseType)
  licenseType!: LicenseType;

  /** Null = unlimited / site licence. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  seats?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  licenseKey?: string | null;

  @IsOptional()
  @IsDateString()
  purchaseDate?: string | null;

  @IsOptional()
  @IsDateString()
  expiryDate?: string | null;

  /** Contract term — both or neither (see normalizeRecurrence). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  renewalInterval?: number | null;

  @IsOptional()
  @IsEnum(RecurrenceUnit)
  renewalUnit?: RecurrenceUnit | null;

  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceCents?: number;

  @IsOptional()
  @IsEnum(BillingPeriod)
  billingPeriod?: BillingPeriod;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  supplier?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  prextraInvoice?: string | null;

  @IsOptional()
  @IsEnum(OwnerType)
  ownerType?: OwnerType | null;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  ownerEmployee?: string | null;

  @IsOptional()
  @IsEnum(Sector)
  ownerSector?: Sector | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string | null;
}

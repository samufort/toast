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
  ValidateIf,
} from 'class-validator';

import type { SoftwareUpdatePayload } from '@abritek/toast-shared';

/** Every field of CreateSoftwareBody, optional. Null clears a nullable column, except the team. */
export class UpdateSoftwareBody implements SoftwareUpdatePayload {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  publisher?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  version?: string | null;

  /** A licence can change team but not lose it, hence no IsOptional (it lets null through). */
  @ValidateIf((_, value) => value !== undefined)
  @IsUUID()
  teamId?: string;

  @IsOptional()
  @IsEnum(SoftwareCategory)
  category?: SoftwareCategory;

  @IsOptional()
  @IsEnum(LicenseType)
  licenseType?: LicenseType;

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

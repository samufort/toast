import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import type { InstallationPayload } from '@abritek/toast-shared';

/** A seat: a person, a device, or both — the service rejects neither. */
export class AddInstallationBody implements InstallationPayload {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  assigneeName?: string | null;

  @IsOptional()
  @IsUUID()
  physicalAssetId?: string | null;

  @IsOptional()
  @IsDateString()
  installedAt?: string | null;

  /** Seat-specific details; null/omitted = inherits from the licence. */
  @IsOptional()
  @IsDateString()
  purchaseDate?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceCents?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  licenseKey?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

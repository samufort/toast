import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import type { InstallationUpdatePayload } from '@abritek/toast-shared';

/** Edits a seat's details. Person and device are fixed — remove and re-add to change who/where. */
export class UpdateInstallationBody implements InstallationUpdatePayload {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  assigneeName?: string | null;

  @IsOptional()
  @IsDateString()
  installedAt?: string | null;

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

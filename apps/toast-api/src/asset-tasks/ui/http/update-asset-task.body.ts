import { RecurrenceUnit } from '@prisma/client';
import { Type } from 'class-transformer';
import {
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

import type { AssetTaskUpdatePayload } from '@abritek/toast-shared';

import { IsChecklist } from '../../../shared/ui/http/is-checklist.decorator';

export class UpdateAssetTaskBody implements AssetTaskUpdatePayload {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @IsUUID()
  teamId?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  recurrenceInterval?: number | null;

  @IsOptional()
  @IsEnum(RecurrenceUnit)
  recurrenceUnit?: RecurrenceUnit | null;

  /** Replaces the whole list. Actions whose label is unchanged keep their tick. */
  @IsOptional()
  @IsChecklist()
  checklist?: string[];

  /**
   * ISO calendar date (YYYY-MM-DD). Null clears the deadline. When omitted on
   * create for a recurring task, defaults to today + one recurrence period.
   */
  @IsOptional()
  @IsDateString()
  dueDate?: string | null;
}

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

import type { AssetTaskPayload } from '@abritek/toast-shared';

export class CreateAssetTaskBody implements AssetTaskPayload {
  /**
   * If provided, copy defaults from the template. Any explicit field below
   * overrides the template value.
   */
  @IsOptional()
  @IsUUID()
  templateId?: string;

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
  @IsUUID()
  assigneeId?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  recurrenceInterval?: number | null;

  @IsOptional()
  @IsEnum(RecurrenceUnit)
  recurrenceUnit?: RecurrenceUnit | null;

  /**
   * ISO calendar date (YYYY-MM-DD). Null clears the deadline. When omitted on
   * create for a recurring task, defaults to today + one recurrence period.
   */
  @IsOptional()
  @IsDateString()
  dueDate?: string | null;
}

import { AssetTaskStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import type { TaskListFilters } from '@abritek/toast-shared';

export class ListAssetTasksQuery implements TaskListFilters {
  @IsOptional()
  @IsEnum(AssetTaskStatus)
  status?: AssetTaskStatus;

  @IsOptional()
  @IsUUID()
  teamId?: string;

  @IsOptional()
  @IsUUID()
  typeId?: string;

  /** Only tasks assigned to this user. Forced to the caller when they lack TASK_READ_ALL. */
  @IsOptional()
  @IsUUID()
  assigneeId?: string;

  /** Shortcut for assigneeId = current user. */
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  mine?: boolean;

  /** Only tasks whose dueDate is on or after this ISO date — pairs with dueBefore for a calendar month. */
  @IsOptional()
  @IsDateString()
  dueAfter?: string;

  /** Only tasks whose dueDate is strictly before today (and still SCHEDULED). */
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  overdue?: boolean;

  /** Only tasks whose dueDate is on or before this ISO date (YYYY-MM-DD). */
  @IsOptional()
  @IsDateString()
  dueBefore?: string;

  /** Matches task name or asset identifier (case-insensitive contains). */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize?: number;
}

import { AssetTaskStatus } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

import type { AssetTaskTransitionPayload } from '@abritek/toast-shared';

export class TransitionAssetTaskBody implements AssetTaskTransitionPayload {
  @IsEnum(AssetTaskStatus)
  status!: AssetTaskStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  /**
   * Optional ISO calendar date. On SCHEDULED it (re)sets the deadline. On DONE
   * for a recurring task it overrides the computed next due date.
   */
  @IsOptional()
  @IsDateString()
  dueDate?: string | null;
}

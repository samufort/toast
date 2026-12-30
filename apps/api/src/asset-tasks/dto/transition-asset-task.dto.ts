import { IsBoolean, IsDateString, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { AssetTaskStatus } from '@prisma/client';

export class TransitionAssetTaskDto {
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

  /** « Suivi rapide »: e-mail the team's manager about this execution. DONE only. */
  @IsOptional()
  @IsBoolean()
  followUp?: boolean;
}

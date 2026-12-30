import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import type { TeamUpdatePayload } from '@abritek/toast-shared';

export class UpdateTeamBody implements TeamUpdatePayload {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  name?: string;
}

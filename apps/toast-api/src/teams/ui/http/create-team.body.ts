import { IsString, MaxLength, MinLength } from 'class-validator';

import type { TeamPayload } from '@abritek/toast-shared';

export class CreateTeamBody implements TeamPayload {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  name!: string;
}

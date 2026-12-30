import { OwnerType } from '@prisma/client';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

import type { TeamUpdatePayload } from '@abritek/toast-shared';

export class UpdateTeamBody implements TeamUpdatePayload {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  name?: string;

  /** Null removes the manager. */
  @IsOptional()
  @IsUUID()
  managerId?: string | null;

  /** Replaces the whole list. */
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  memberIds?: string[];

  /** Not IsOptional: that would let `null` through to a non-nullable column. */
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  memberSelfAssign?: boolean;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  showAssetInCalendar?: boolean;

  /** Null = no default. */
  @IsOptional()
  @IsEnum(OwnerType)
  defaultOwnerType?: OwnerType | null;
}

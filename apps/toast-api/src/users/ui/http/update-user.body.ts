import { Permission } from '@prisma/client';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import type { UpdateUserPayload } from '@abritek/toast-shared';

export class UpdateUserBody implements UpdateUserPayload {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;

  @IsOptional()
  @IsBoolean()
  isAdmin?: boolean;

  @IsOptional()
  @IsArray()
  @IsEnum(Permission, { each: true })
  @ArrayUnique()
  permissions?: Permission[];
}

import { Permission } from '@prisma/client';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import type { CreateUserPayload } from '@abritek/toast-shared';

export class CreateUserBody implements CreateUserPayload {
  @IsEmail()
  email!: string;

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

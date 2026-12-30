import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { OwnerType, Sector } from '@prisma/client';

export class ListAssetsDto {
  @IsOptional() @IsUUID()
  typeId?: string;

  @IsOptional() @IsUUID()
  teamId?: string;

  /** Only assets that predate teams and were never linked to one. */
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  withoutTeam?: boolean;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  @IsBoolean()
  active?: boolean;

  @IsOptional() @IsEnum(OwnerType)
  ownerType?: OwnerType;

  @IsOptional() @IsEnum(Sector)
  sector?: Sector;

  @IsOptional() @IsString()
  search?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200)
  pageSize?: number;
}

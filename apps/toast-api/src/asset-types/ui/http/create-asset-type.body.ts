import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type { AssetTypePayload } from '@abritek/toast-shared';

export class CreateAssetTypeBody implements AssetTypePayload {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  label!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  order?: number;
}

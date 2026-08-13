import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { AssetTaskStatus } from '@prisma/client';

export class TransitionAssetTaskDto {
  @IsEnum(AssetTaskStatus)
  status!: AssetTaskStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateTeamBody {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  name?: string;
}

import { IsOptional, IsString, MaxLength } from 'class-validator';

/** Multipart body: `body` (text, optional) + `files[]` (0–10 media files). */
export class CreateTaskNoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  body?: string;
}

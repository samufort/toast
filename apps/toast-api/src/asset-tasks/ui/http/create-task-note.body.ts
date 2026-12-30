import { IsOptional, IsString, MaxLength } from 'class-validator';

import type { TaskNotePayload } from '@abritek/toast-shared';

/** Multipart body: `body` (text, optional) + `files[]` (0–10 media files). */
export class CreateTaskNoteBody implements TaskNotePayload {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  body?: string;
}

import { IsBoolean } from 'class-validator';

import type { ChecklistItemTogglePayload } from '@abritek/toast-shared';

export class ToggleChecklistItemBody implements ChecklistItemTogglePayload {
  @IsBoolean()
  done!: boolean;
}

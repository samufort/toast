import { IsOptional, IsUUID, ValidateIf } from 'class-validator';

import type { AssetTaskAssignPayload } from '@abritek/toast-shared';

export class AssignAssetTaskBody implements AssetTaskAssignPayload {
  /** User id to assign, or null to unassign. */
  @ValidateIf((o: AssignAssetTaskBody) => o.assigneeId !== null)
  @IsOptional()
  @IsUUID()
  assigneeId!: string | null;
}

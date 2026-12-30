import { IsOptional, IsUUID, ValidateIf } from 'class-validator';

export class AssignAssetTaskBody {
  /** User id to assign, or null to unassign. */
  @ValidateIf((o) => o.assigneeId !== null)
  @IsOptional()
  @IsUUID()
  assigneeId!: string | null;
}

import type { Assignee, OwnerType } from './asset.contract.js';

export type Team = {
  id: string;
  name: string;
  managerId: string | null;
  manager: Assignee | null;
  memberIds: string[];
  /** Members may take the team's unassigned tasks and execute them. */
  memberSelfAssign: boolean;
  /** Calendar chips show the asset's name before the task's. */
  showAssetInCalendar: boolean;
  /** Pre-selected owner type on a new physical asset. */
  defaultOwnerType: OwnerType | null;
  createdAt: string;
  updatedAt: string;
};

export type TeamPayload = { name: string };

export type TeamUpdatePayload = Partial<
  Pick<
    Team,
    | 'name'
    | 'managerId'
    | 'memberIds'
    | 'memberSelfAssign'
    | 'showAssetInCalendar'
    | 'defaultOwnerType'
  >
>;

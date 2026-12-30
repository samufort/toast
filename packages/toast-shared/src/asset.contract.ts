import type { CustomFields } from './asset-type.contract.js';

export const OWNER_TYPES = ['EMPLOYEE', 'SECTOR'] as const;
export type OwnerType = (typeof OWNER_TYPES)[number];

export const SECTORS = [
  'RECEPTION',
  'PREPARATION_BAS',
  'PREPARATION_HAUT',
  'MONTAGE_PORTE',
  'MONTAGE_FENETRES',
  'MONTAGE_OB_PP',
  'PEINTURE',
  'SPECIAUX',
  'EXPEDITION',
  'ENTRETIEN',
  'EXTERIEUR_BATIMENT_GARAGE',
  'INFORMATIQUE_BUREAU',
  'ROTOX',
] as const;
export type Sector = (typeof SECTORS)[number];

export type PhysicalAsset = {
  id: string;
  identifier: string;
  typeId: string;
  /** Null only on assets that predate teams. */
  teamId: string | null;
  brand: string;
  model: string;
  purchaseDate: string;
  supplier: string;
  priceCents: number;
  active: boolean;

  ownerType: OwnerType;
  ownerEmployee: string | null;
  ownerSector: Sector | null;

  warrantyEndDate: string | null;
  prextraInvoice: string | null;
  serialNumber: string | null;
  label: string | null;

  customFields: CustomFields;

  createdAt: string;
  updatedAt: string;
};

type AssetOptionalField =
  | 'ownerEmployee'
  | 'ownerSector'
  | 'warrantyEndDate'
  | 'prextraInvoice'
  | 'serialNumber'
  | 'label'
  | 'customFields';

export type AssetPayload = Omit<
  PhysicalAsset,
  'id' | 'teamId' | 'active' | 'createdAt' | 'updatedAt' | AssetOptionalField
> &
  Partial<Pick<PhysicalAsset, AssetOptionalField>> & { teamId: string };

export type AssetUpdatePayload = Partial<AssetPayload>;

export type ListResult = {
  items: PhysicalAsset[];
  total: number;
  page: number;
  pageSize: number;
};

export type ListFilters = {
  typeId?: string;
  teamId?: string;
  withoutTeam?: boolean;
  active?: boolean;
  ownerType?: OwnerType;
  sector?: Sector;
  search?: string;
  page?: number;
  pageSize?: number;
};

export const ASSET_HISTORY_ACTIONS = [
  'CREATED',
  'UPDATED',
  'DEACTIVATED',
  'REACTIVATED',
  'TASK_SCHEDULED',
  'TASK_DONE',
  'TASK_CANCELLED',
  'TASK_ASSIGNED',
  'ATTACHMENT_ADDED',
  'ATTACHMENT_REMOVED',
  'TASK_NOTE_ADDED',
  'TASK_NOTE_REMOVED',
] as const;
export type AssetHistoryAction = (typeof ASSET_HISTORY_ACTIONS)[number];

/** Slice of a User that task endpoints embed as `assignee`. */
export type Assignee = {
  id: string;
  email: string;
  displayName: string | null;
};

export type AssetTaskHistoryEvent = {
  id: string;
  taskId: string;
  assetId: string;
  actor: AssetHistoryActor;
  action: AssetHistoryAction;
  changes: AssetDiff;
  notes: string | null;
  createdAt: string;
};

export type AssetDiffValue = string | number | boolean | null;

export type AssetDiff = Record<string, { from: AssetDiffValue; to: AssetDiffValue }>;

export type AssetHistoryActor = {
  id: string;
  email: string;
  displayName: string | null;
} | null;

export type AssetHistoryTaskRef = {
  id: string;
  name: string;
  teamId: string | null;
} | null;

export type AssetHistoryEvent = {
  id: string;
  assetId: string;
  actor: AssetHistoryActor;
  action: AssetHistoryAction;
  changes: AssetDiff;
  taskId: string | null;
  task: AssetHistoryTaskRef;
  notes: string | null;
  createdAt: string;
};

export type AssetAttachment = {
  id: string;
  assetId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  uploadedById: string | null;
  uploadedBy: Assignee | null;
  createdAt: string;
};

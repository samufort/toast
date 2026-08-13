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

export const ASSET_FIELD_KINDS = ['TEXT', 'NUMBER', 'BOOLEAN', 'SELECT'] as const;
export type AssetFieldKind = (typeof ASSET_FIELD_KINDS)[number];

export type AssetType = {
  id: string;
  key: string;
  label: string;
  order: number;
  createdAt: string;
  updatedAt: string;
};

export type FieldDefOption = { value: string; label: string };

export type AssetTypeFieldDef = {
  id: string;
  assetTypeId: string;
  key: string;
  label: string;
  kind: AssetFieldKind;
  required: boolean;
  options: FieldDefOption[];
  order: number;
  createdAt: string;
  updatedAt: string;
};

export type CustomFieldValue = string | number | boolean | null;
export type CustomFields = Record<string, CustomFieldValue>;

export type PhysicalAsset = {
  id: string;
  identifier: string;
  typeId: string;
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

export type AssetPayload = Omit<PhysicalAsset, 'id' | 'active' | 'createdAt' | 'updatedAt'>;

export type ListResult = {
  items: PhysicalAsset[];
  total: number;
  page: number;
  pageSize: number;
};

export type ListFilters = {
  typeId?: string;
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
] as const;
export type AssetHistoryAction = (typeof ASSET_HISTORY_ACTIONS)[number];

export const ASSET_TASK_STATUSES = ['SCHEDULED', 'DONE', 'CANCELLED'] as const;
export type AssetTaskStatus = (typeof ASSET_TASK_STATUSES)[number];

export const RECURRENCE_UNITS = ['DAY', 'WEEK', 'MONTH', 'YEAR'] as const;
export type RecurrenceUnit = (typeof RECURRENCE_UNITS)[number];

export type Team = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type TeamPayload = { name: string };
export type TeamUpdatePayload = Partial<TeamPayload>;

export type AssetTypeTaskTemplate = {
  id: string;
  assetTypeId: string;
  name: string;
  description: string | null;
  teamId: string | null;
  recurrenceInterval: number | null;
  recurrenceUnit: RecurrenceUnit | null;
  order: number;
  createdAt: string;
  updatedAt: string;
};

export type AssetTask = {
  id: string;
  assetId: string;
  templateId: string | null;
  name: string;
  description: string | null;
  teamId: string | null;
  recurrenceInterval: number | null;
  recurrenceUnit: RecurrenceUnit | null;
  status: AssetTaskStatus;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type TaskTemplatePayload = {
  name: string;
  description?: string | null;
  teamId?: string | null;
  recurrenceInterval?: number | null;
  recurrenceUnit?: RecurrenceUnit | null;
  order?: number;
};

export type TaskTemplateUpdatePayload = Partial<TaskTemplatePayload>;

export type AssetTaskPayload = {
  templateId?: string;
  name?: string;
  description?: string | null;
  teamId?: string | null;
  recurrenceInterval?: number | null;
  recurrenceUnit?: RecurrenceUnit | null;
};

export type AssetTaskUpdatePayload = {
  name?: string;
  description?: string | null;
  teamId?: string | null;
  recurrenceInterval?: number | null;
  recurrenceUnit?: RecurrenceUnit | null;
};

export type AssetTaskTransitionPayload = {
  status: AssetTaskStatus;
  notes?: string | null;
};

export type AssetTaskHistoryEvent = {
  id: string;
  taskId: string;
  assetId: string;
  actor: AssetHistoryActor;
  action: AssetHistoryAction;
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

export type AssetTypePayload = {
  label: string;
  order?: number;
};

export type AssetTypeUpdatePayload = Partial<AssetTypePayload>;

export type FieldDefPayload = {
  assetTypeId: string;
  key: string;
  label: string;
  kind: AssetFieldKind;
  required?: boolean;
  options?: FieldDefOption[];
  order?: number;
};

export type FieldDefUpdatePayload = Partial<Omit<FieldDefPayload, 'assetTypeId' | 'key'>>;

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
] as const;
export type AssetHistoryAction = (typeof ASSET_HISTORY_ACTIONS)[number];

export type AssetDiffValue = string | number | boolean | null;
export type AssetDiff = Record<string, { from: AssetDiffValue; to: AssetDiffValue }>;

export type AssetHistoryActor = {
  id: string;
  email: string;
  displayName: string | null;
} | null;

export type AssetHistoryEvent = {
  id: string;
  assetId: string;
  actor: AssetHistoryActor;
  action: AssetHistoryAction;
  changes: AssetDiff;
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

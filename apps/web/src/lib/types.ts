export const ASSET_TYPES = [
  'COMPUTER',
  'MONITOR',
  'PHONE',
  'SWITCH',
  'WIFI_TRANSMITTER',
  'BATTERY',
  'RECORDER',
  'CAMERA',
  'SECURITY_MODULE',
  'FIREWALL',
  'ROUTER',
  'SERVER',
  'TELEVISION',
  'TABLET',
  'SCANNER',
  'PAPER_PRINTER',
  'LABEL_PRINTER',
] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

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

export const CAMERA_USAGES = ['SECURITY', 'OPERATIONS'] as const;
export type CameraUsage = (typeof CAMERA_USAGES)[number];

export type PhysicalAsset = {
  id: string;
  identifier: string;
  type: AssetType;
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

  monitorTouch: boolean | null;
  phoneFactory: boolean | null;
  cameraUsage: CameraUsage | null;
  securityDoor: number | null;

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
  type?: AssetType;
  active?: boolean;
  ownerType?: OwnerType;
  sector?: Sector;
  search?: string;
  page?: number;
  pageSize?: number;
};

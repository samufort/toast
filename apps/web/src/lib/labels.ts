import type { Permission } from '../auth/permissions';
import {
  ASSET_TYPES,
  CAMERA_USAGES,
  OWNER_TYPES,
  SECTORS,
  type AssetDiffValue,
  type AssetHistoryAction,
  type AssetType,
  type CameraUsage,
  type OwnerType,
  type Sector,
} from './types';

export const ASSET_TYPE_LABEL: Record<AssetType, string> = {
  COMPUTER: 'Ordinateur',
  MONITOR: 'Écran',
  PHONE: 'Téléphone',
  SWITCH: 'Switch',
  WIFI_TRANSMITTER: 'Transmetteur WiFi',
  BATTERY: 'Batterie',
  RECORDER: 'Enregistreur',
  CAMERA: 'Caméra',
  SECURITY_MODULE: 'Module de sécurité',
  FIREWALL: 'Pare-Feu',
  ROUTER: 'Routeur',
  SERVER: 'Serveur',
  TELEVISION: 'Téléviseur',
  TABLET: 'Tablette',
  SCANNER: 'Scanneur',
  PAPER_PRINTER: 'Imprimante papier',
  LABEL_PRINTER: 'Imprimante étiquette',
};

export const OWNER_TYPE_LABEL: Record<OwnerType, string> = {
  EMPLOYEE: 'Employé',
  SECTOR: 'Secteur',
};

export const SECTOR_LABEL: Record<Sector, string> = {
  RECEPTION: 'Département Réception',
  PREPARATION_BAS: 'Département zone préparation bas',
  PREPARATION_HAUT: 'Département zone préparation haut',
  MONTAGE_PORTE: 'Département montage porte',
  MONTAGE_FENETRES: 'Département montage fenêtres',
  MONTAGE_OB_PP: 'Département montage OB/PP',
  PEINTURE: 'Département de peinture',
  SPECIAUX: 'Département de spéciaux',
  EXPEDITION: 'Département expédition',
  ENTRETIEN: 'Département d’entretien',
  EXTERIEUR_BATIMENT_GARAGE: 'Extérieur bâtiment et garage',
  INFORMATIQUE_BUREAU: 'Informatique bureau',
  ROTOX: 'Département Rotox',
};

export const CAMERA_USAGE_LABEL: Record<CameraUsage, string> = {
  SECURITY: 'Sécurité',
  OPERATIONS: 'Opérations',
};

type Option<T extends string> = { value: T; label: string };

export const TYPE_OPTIONS: Option<AssetType>[] = ASSET_TYPES.map((t) => ({
  value: t,
  label: ASSET_TYPE_LABEL[t],
}));

export const OWNER_TYPE_OPTIONS: Option<OwnerType>[] = OWNER_TYPES.map((t) => ({
  value: t,
  label: OWNER_TYPE_LABEL[t],
}));

export const SECTOR_OPTIONS: Option<Sector>[] = SECTORS.map((s) => ({
  value: s,
  label: SECTOR_LABEL[s],
}));

export const CAMERA_USAGE_OPTIONS: Option<CameraUsage>[] = CAMERA_USAGES.map((u) => ({
  value: u,
  label: CAMERA_USAGE_LABEL[u],
}));

export function formatPrice(cents: number): string {
  return new Intl.NumberFormat('fr-CA', {
    style: 'currency',
    currency: 'CAD',
  }).format(cents / 100);
}

export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('fr-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export const ASSET_HISTORY_ACTION_LABEL: Record<AssetHistoryAction, string> = {
  CREATED: 'Créé',
  UPDATED: 'Modifié',
  DEACTIVATED: 'Désactivé',
  REACTIVATED: 'Réactivé',
};

/**
 * French labels for PhysicalAsset fields, used by the history timeline to
 * render diffs. Keep keys aligned with the DIFF_FIELDS constant on the API.
 */
export const ASSET_FIELD_LABEL: Record<string, string> = {
  identifier: 'Identifiant',
  type: 'Type',
  brand: 'Marque',
  model: 'Modèle',
  purchaseDate: 'Date d’achat',
  supplier: 'Fournisseur',
  priceCents: 'Prix',
  ownerType: 'Type de propriétaire',
  ownerEmployee: 'Employé',
  ownerSector: 'Secteur',
  warrantyEndDate: 'Date de fin de garantie',
  prextraInvoice: 'Facture Prextra',
  serialNumber: 'Numéro de série',
  label: 'Label',
  monitorTouch: 'Tactile',
  phoneFactory: 'Téléphone d’usine',
  cameraUsage: 'Usage',
  securityDoor: 'Porte',
};

export function formatAssetValue(field: string, value: AssetDiffValue): string {
  if (value === null || value === undefined) return '—';
  if (field === 'priceCents' && typeof value === 'number') return formatPrice(value);
  if ((field === 'purchaseDate' || field === 'warrantyEndDate') && typeof value === 'string') {
    return formatDate(value);
  }
  if (field === 'type' && typeof value === 'string' && value in ASSET_TYPE_LABEL) {
    return ASSET_TYPE_LABEL[value as AssetType];
  }
  if (field === 'ownerType' && typeof value === 'string' && value in OWNER_TYPE_LABEL) {
    return OWNER_TYPE_LABEL[value as OwnerType];
  }
  if (field === 'ownerSector' && typeof value === 'string' && value in SECTOR_LABEL) {
    return SECTOR_LABEL[value as Sector];
  }
  if (field === 'cameraUsage' && typeof value === 'string' && value in CAMERA_USAGE_LABEL) {
    return CAMERA_USAGE_LABEL[value as CameraUsage];
  }
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  return String(value);
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export type PermissionGroup = {
  key: string;
  label: string;
  permissions: { value: Permission; label: string }[];
};

/**
 * Drives the admin "edit permissions" checkbox grid. Add new groups as new
 * resource families ship (SoftwareAssets, Dashboards, Tasks, …).
 */
export const PERMISSION_CATALOGUE: PermissionGroup[] = [
  {
    key: 'physical_assets',
    label: 'Actifs physiques',
    permissions: [
      { value: 'PHYSICAL_ASSET_READ', label: 'Lecture' },
      { value: 'PHYSICAL_ASSET_MANAGE', label: 'Gestion' },
    ],
  },
];

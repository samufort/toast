import type { Permission } from '../auth/permissions';
import {
  ASSET_FIELD_KINDS,
  OWNER_TYPES,
  RECURRENCE_UNITS,
  SECTORS,
  type AssetDiffValue,
  type AssetFieldKind,
  type AssetHistoryAction,
  type AssetTaskStatus,
  type AssetType,
  type AssetTypeFieldDef,
  type OwnerType,
  type RecurrenceUnit,
  type Sector,
} from './types';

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

export const ASSET_FIELD_KIND_LABEL: Record<AssetFieldKind, string> = {
  TEXT: 'Texte',
  NUMBER: 'Nombre',
  BOOLEAN: 'Booléen',
  SELECT: 'Liste déroulante',
};

type Option<T extends string> = { value: T; label: string };

export const OWNER_TYPE_OPTIONS: Option<OwnerType>[] = OWNER_TYPES.map((t) => ({
  value: t,
  label: OWNER_TYPE_LABEL[t],
}));

export const SECTOR_OPTIONS: Option<Sector>[] = SECTORS.map((s) => ({
  value: s,
  label: SECTOR_LABEL[s],
}));

export const FIELD_KIND_OPTIONS: Option<AssetFieldKind>[] = ASSET_FIELD_KINDS.map((k) => ({
  value: k,
  label: ASSET_FIELD_KIND_LABEL[k],
}));

export function typeOptions(types: AssetType[]): Option<string>[] {
  return types.map((t) => ({ value: t.id, label: t.label }));
}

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
  TASK_SCHEDULED: 'Tâche planifiée',
  TASK_DONE: 'Tâche effectuée',
  TASK_CANCELLED: 'Tâche annulée',
};

export const ASSET_TASK_STATUS_LABEL: Record<AssetTaskStatus, string> = {
  SCHEDULED: 'Planifiée',
  DONE: 'Effectuée',
  CANCELLED: 'Annulée',
};

/** Singular labels for "every N <unit>" rendering. */
export const RECURRENCE_UNIT_SINGULAR: Record<RecurrenceUnit, string> = {
  DAY: 'jour',
  WEEK: 'semaine',
  MONTH: 'mois',
  YEAR: 'an',
};

/** Plural labels (for N>1). MONTH is invariant. */
export const RECURRENCE_UNIT_PLURAL: Record<RecurrenceUnit, string> = {
  DAY: 'jours',
  WEEK: 'semaines',
  MONTH: 'mois',
  YEAR: 'ans',
};

export const RECURRENCE_UNIT_OPTIONS: Option<RecurrenceUnit>[] = RECURRENCE_UNITS.map((u) => ({
  value: u,
  label: RECURRENCE_UNIT_PLURAL[u],
}));

export function formatRecurrence(
  interval: number | null,
  unit: RecurrenceUnit | null,
): string {
  if (!interval || !unit) return 'Aucune';
  if (interval === 1) {
    // "tous les jours/semaines/mois/ans" reads better than "tous les 1 jour"
    return `Tous les ${RECURRENCE_UNIT_PLURAL[unit]}`;
  }
  return `Tous les ${interval} ${RECURRENCE_UNIT_PLURAL[unit]}`;
}

/**
 * French labels for built-in PhysicalAsset fields, used by the history timeline
 * to render diffs. Custom fields resolve their labels via the field def lookup
 * passed to formatAssetValue / fieldLabel.
 */
export const ASSET_FIELD_LABEL: Record<string, string> = {
  identifier: 'Identifiant',
  typeId: 'Type',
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
};

export function fieldLabel(
  field: string,
  defByKey: Map<string, AssetTypeFieldDef>,
): string {
  return ASSET_FIELD_LABEL[field] ?? defByKey.get(field)?.label ?? field;
}

/**
 * Resolve a `typeId` diff value to a label. Falls back to lookup by `key`
 * because pre-refactor history rows store the enum-string (e.g. "MONITOR")
 * rather than a UUID.
 */
function resolveTypeLabel(
  value: string,
  typeById: Map<string, AssetType>,
  typeByKey: Map<string, AssetType>,
): string {
  return typeById.get(value)?.label ?? typeByKey.get(value)?.label ?? value;
}

export function formatAssetValue(
  field: string,
  value: AssetDiffValue,
  defByKey: Map<string, AssetTypeFieldDef>,
  typeById: Map<string, AssetType>,
  typeByKey: Map<string, AssetType>,
): string {
  if (value === null || value === undefined) return '—';
  if (field === 'priceCents' && typeof value === 'number') return formatPrice(value);
  if ((field === 'purchaseDate' || field === 'warrantyEndDate') && typeof value === 'string') {
    return formatDate(value);
  }
  if ((field === 'typeId' || field === 'type') && typeof value === 'string') {
    return resolveTypeLabel(value, typeById, typeByKey);
  }
  if (field === 'ownerType' && typeof value === 'string' && value in OWNER_TYPE_LABEL) {
    return OWNER_TYPE_LABEL[value as OwnerType];
  }
  if (field === 'ownerSector' && typeof value === 'string' && value in SECTOR_LABEL) {
    return SECTOR_LABEL[value as Sector];
  }

  const def = defByKey.get(field);
  if (def?.kind === 'SELECT' && typeof value === 'string') {
    const opt = def.options.find((o) => o.value === value);
    if (opt) return opt.label;
  }
  if (def?.kind === 'BOOLEAN' || typeof value === 'boolean') {
    return value ? 'Oui' : 'Non';
  }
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
  {
    key: 'asset_types',
    label: 'Types d’actifs',
    permissions: [
      { value: 'ASSET_TYPE_MANAGE', label: 'Gestion des types et de leurs champs' },
    ],
  },
];

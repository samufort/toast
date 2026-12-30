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
  type FollowUpResult,
  type OwnerType,
  type RecurrenceUnit,
  type Sector,
  type Team,
  BILLING_PERIODS,
  LICENSE_TYPES,
  SOFTWARE_CATEGORIES,
  type BillingPeriod,
  type LicenseType,
  type SoftwareCategory,
  type SoftwareHistoryAction,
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

/** Value of the « Sans équipe » choice in the list filters. */
export const NO_TEAM = 'none';

/** Filter patch for the team dropdown of the asset lists. */
export function teamFilter(value: string): { teamId?: string; withoutTeam?: boolean } {
  return value === NO_TEAM
    ? { teamId: undefined, withoutTeam: true }
    : { teamId: value || undefined, withoutTeam: undefined };
}

export function formatPrice(cents: number): string {
  return new Intl.NumberFormat('fr-CA', {
    style: 'currency',
    currency: 'CAD',
  }).format(cents / 100);
}

/**
 * Calendar date (`@db.Date` column or `YYYY-MM-DD`). The API sends those as UTC
 * midnight, so they must be read in UTC: in Québec, local time is the day before.
 */
export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('fr-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'UTC',
  });
}

/** Local day of a real timestamp (e.g. `lastLoginAt`), as opposed to a calendar date. */
export function formatTimestampDay(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-CA', {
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
  TASK_ASSIGNED: 'Tâche assignée',
  ATTACHMENT_ADDED: 'Pièce jointe ajoutée',
  ATTACHMENT_REMOVED: 'Pièce jointe retirée',
  TASK_NOTE_ADDED: 'Note d’exécution',
  TASK_NOTE_REMOVED: 'Note retirée',
};

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} Ko`;
  return `${(n / 1024 / 1024).toLocaleString('fr-CA', { maximumFractionDigits: 1 })} Mo`;
}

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

/** How a task's deadline relates to today. `none` = no deadline or not actionable. */
export type DueState = 'none' | 'overdue' | 'today' | 'soon' | 'later';

const SOON_DAYS = 7;

export function dueState(dueDate: string | null, status: AssetTaskStatus): DueState {
  if (!dueDate || status !== 'SCHEDULED') return 'none';
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const due = new Date(dueDate);
  const dueUtc = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  const days = Math.round((dueUtc - todayUtc) / 86_400_000);
  if (days < 0) return 'overdue';
  if (days === 0) return 'today';
  if (days <= SOON_DAYS) return 'soon';
  return 'later';
}

export const DUE_STATE_LABEL: Record<Exclude<DueState, 'none' | 'later'>, string> = {
  overdue: 'En retard',
  today: 'Aujourd’hui',
  soon: 'Bientôt',
};

/** "Échéance : 12 janv. 2027" with a relative hint when it's close or past. */
export function formatDueDate(dueDate: string | null): string {
  if (!dueDate) return 'Aucune échéance';
  return formatDate(dueDate);
}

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
  dueDate: 'Échéance',
  assignee: 'Assigné à',
  followUp: 'Suivi rapide',
  fileName: 'Fichier',
  attachments: 'Fichiers',
  checklist: 'Actions cochées',
  identifier: 'Identifiant',
  typeId: 'Type',
  teamId: 'Équipe',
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
  label: 'Libellé',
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

/** History rows keep the team's id; a team can be deleted once nothing uses it. */
function teamLabel(value: AssetDiffValue, teamById: Map<string, Team>): string {
  return teamById.get(String(value))?.name ?? 'Équipe supprimée';
}

export function formatAssetValue(
  field: string,
  value: AssetDiffValue,
  defByKey: Map<string, AssetTypeFieldDef>,
  typeById: Map<string, AssetType>,
  typeByKey: Map<string, AssetType>,
  teamById: Map<string, Team>,
): string {
  if (value === null || value === undefined) return '—';
  if (field === 'teamId') return teamLabel(value, teamById);
  if (field === 'priceCents' && typeof value === 'number') return formatPrice(value);
  if (
    (field === 'purchaseDate' || field === 'warrantyEndDate' || field === 'dueDate') &&
    typeof value === 'string'
  ) {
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
  {
    key: 'software_assets',
    label: 'Actifs logiciels',
    permissions: [
      { value: 'SOFTWARE_ASSET_READ', label: 'Lecture' },
      { value: 'SOFTWARE_ASSET_MANAGE', label: 'Gestion' },
    ],
  },
  {
    key: 'tasks',
    label: 'Tâches',
    permissions: [
      { value: 'TASK_READ_OWN', label: 'Voir et exécuter mes tâches' },
      { value: 'TASK_READ_ALL', label: 'Voir toutes les tâches' },
      { value: 'TASK_ASSIGN', label: 'Assigner et agir sur toute tâche' },
      { value: 'TASK_MANAGE', label: 'Créer, modifier et retirer des tâches' },
    ],
  },
];

// ---------- Software assets ----------

export const SOFTWARE_CATEGORY_LABEL: Record<SoftwareCategory, string> = {
  OPERATING_SYSTEM: 'Système d’exploitation',
  OFFICE_SUITE: 'Bureautique',
  CAD_ENGINEERING: 'CAO / ingénierie',
  ERP_BUSINESS: 'ERP / gestion',
  SECURITY: 'Sécurité',
  BACKUP_INFRASTRUCTURE: 'Sauvegarde / infrastructure',
  COMMUNICATION: 'Communication',
  DEVELOPMENT: 'Développement',
  UTILITY: 'Utilitaire',
  OTHER: 'Autre',
};

export const LICENSE_TYPE_LABEL: Record<LicenseType, string> = {
  PERPETUAL: 'Perpétuelle',
  SUBSCRIPTION: 'Abonnement',
  OEM: 'OEM',
  FREE: 'Gratuit / libre',
  TRIAL: 'Essai',
};

export const BILLING_PERIOD_LABEL: Record<BillingPeriod, string> = {
  ONE_TIME: 'Paiement unique',
  MONTHLY: 'Mensuel',
  YEARLY: 'Annuel',
};

export const SOFTWARE_CATEGORY_OPTIONS: Option<SoftwareCategory>[] = SOFTWARE_CATEGORIES.map((c) => ({
  value: c,
  label: SOFTWARE_CATEGORY_LABEL[c],
}));
export const LICENSE_TYPE_OPTIONS: Option<LicenseType>[] = LICENSE_TYPES.map((l) => ({
  value: l,
  label: LICENSE_TYPE_LABEL[l],
}));
export const BILLING_PERIOD_OPTIONS: Option<BillingPeriod>[] = BILLING_PERIODS.map((b) => ({
  value: b,
  label: BILLING_PERIOD_LABEL[b],
}));

export const SOFTWARE_HISTORY_ACTION_LABEL: Record<SoftwareHistoryAction, string> = {
  CREATED: 'Créé',
  UPDATED: 'Modifié',
  DEACTIVATED: 'Désactivé',
  REACTIVATED: 'Réactivé',
  INSTALLATION_ADDED: 'Poste attribué',
  INSTALLATION_REMOVED: 'Attribution retirée',
  ATTACHMENT_ADDED: 'Pièce jointe ajoutée',
  ATTACHMENT_REMOVED: 'Pièce jointe retirée',
  RENEWED: 'Licence renouvelée',
};

/** French labels for SoftwareAsset diff fields — mirror of DIFF_FIELDS in software.service.ts. */
export const SOFTWARE_FIELD_LABEL: Record<string, string> = {
  name: 'Nom',
  publisher: 'Éditeur',
  version: 'Version',
  teamId: 'Équipe',
  category: 'Catégorie',
  licenseType: 'Type de licence',
  seats: 'Postes',
  licenseKey: 'Clé de licence',
  purchaseDate: 'Date d’achat',
  expiryDate: 'Échéance',
  renewalInterval: 'Récurrence (intervalle)',
  renewalUnit: 'Récurrence (unité)',
  autoRenew: 'Renouvellement automatique',
  priceCents: 'Prix',
  billingPeriod: 'Facturation',
  supplier: 'Fournisseur',
  prextraInvoice: 'Facture Prextra',
  ownerType: 'Type de propriétaire',
  ownerEmployee: 'Employé',
  ownerSector: 'Secteur',
  notes: 'Notes',
  installation: 'Attribution',
  trigger: 'Déclencheur',
  'seat.assigneeName': 'Personne (poste)',
  'seat.installedAt': 'Date d’attribution (poste)',
  'seat.purchaseDate': 'Date d’achat (poste)',
  'seat.priceCents': 'Prix (poste)',
  'seat.licenseKey': 'Clé (poste)',
  'seat.notes': 'Notes (poste)',
  fileName: 'Fichier',
};

export function formatSoftwareValue(
  field: string,
  value: AssetDiffValue,
  teamById: Map<string, Team>,
): string {
  if (value === null || value === undefined) return '—';
  if (field === 'teamId') return teamLabel(value, teamById);
  if ((field === 'priceCents' || field === 'seat.priceCents') && typeof value === 'number') return formatPrice(value);
  if (
    (field === 'purchaseDate' || field === 'expiryDate' || field.startsWith('seat.') && field.endsWith('Date') || field === 'seat.installedAt') &&
    typeof value === 'string'
  ) {
    return formatDate(value);
  }
  if (field === 'category' && typeof value === 'string' && value in SOFTWARE_CATEGORY_LABEL) {
    return SOFTWARE_CATEGORY_LABEL[value as SoftwareCategory];
  }
  if (field === 'licenseType' && typeof value === 'string' && value in LICENSE_TYPE_LABEL) {
    return LICENSE_TYPE_LABEL[value as LicenseType];
  }
  if (field === 'billingPeriod' && typeof value === 'string' && value in BILLING_PERIOD_LABEL) {
    return BILLING_PERIOD_LABEL[value as BillingPeriod];
  }
  if (field === 'ownerType' && typeof value === 'string' && value in OWNER_TYPE_LABEL) {
    return OWNER_TYPE_LABEL[value as OwnerType];
  }
  if (field === 'ownerSector' && typeof value === 'string' && value in SECTOR_LABEL) {
    return SECTOR_LABEL[value as Sector];
  }
  if (field === 'renewalUnit' && typeof value === 'string' && value in RECURRENCE_UNIT_PLURAL) {
    return RECURRENCE_UNIT_PLURAL[value as RecurrenceUnit];
  }
  if (field === 'autoRenew' || typeof value === 'boolean') return value ? 'Oui' : 'Non';
  return String(value);
}

/** "Tous les 3 ans · renouvellement auto" */
export function formatLicenceTerm(interval: number | null, unit: RecurrenceUnit | null, autoRenew: boolean): string {
  const term = interval && unit ? formatRecurrence(interval, unit) : null;
  if (!term && !autoRenew) return '—';
  return [term, autoRenew ? 'renouvellement auto' : null].filter(Boolean).join(' · ');
}

/** Expiry state of a licence; "soon" = within 30 days by default. */
export type ExpiryState = 'none' | 'expired' | 'soon' | 'later';

export function expiryState(expiryDate: string | null, soonDays = 30): ExpiryState {
  if (!expiryDate) return 'none';
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const d = new Date(expiryDate);
  const dUtc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const days = Math.round((dUtc - todayUtc) / 86_400_000);
  if (days < 0) return 'expired';
  if (days <= soonDays) return 'soon';
  return 'later';
}

/** "12 / 25" or "3 · illimité", plus the over-allocation flag. */
export function formatSeats(used: number, seats: number | null): { text: string; over: boolean } {
  if (seats === null) return { text: `${used} · illimité`, over: false };
  return { text: `${used} / ${seats}`, over: used > seats };
}

/** Display name for an assignee slice. */
/** What to tell the user when a « Suivi rapide » e-mail didn't go out, or null. */
export function followUpProblem(result: FollowUpResult | undefined): string | null {
  switch (result) {
    case 'FAILED':
      return 'L’exécution est enregistrée, mais le courriel n’a pas pu être envoyé au gestionnaire. Avisez-le directement.';
    case 'NOT_CONFIGURED':
      return 'L’exécution est enregistrée, mais le gestionnaire n’a pas été avisé : l’envoi de courriels n’est pas encore configuré dans Toast.';
    default:
      return null;
  }
}

export function assigneeLabel(a: { displayName: string | null; email: string } | null): string {
  if (!a) return 'Non assignée';
  return a.displayName ?? a.email;
}

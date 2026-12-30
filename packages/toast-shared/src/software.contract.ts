import type { AssetDiff, AssetHistoryActor, OwnerType, Sector } from './asset.contract.js';
import type { RecurrenceUnit } from './task.contract.js';

export const SOFTWARE_CATEGORIES = [
  'OPERATING_SYSTEM',
  'OFFICE_SUITE',
  'CAD_ENGINEERING',
  'ERP_BUSINESS',
  'SECURITY',
  'BACKUP_INFRASTRUCTURE',
  'COMMUNICATION',
  'DEVELOPMENT',
  'UTILITY',
  'OTHER',
] as const;
export type SoftwareCategory = (typeof SOFTWARE_CATEGORIES)[number];

export const LICENSE_TYPES = ['PERPETUAL', 'SUBSCRIPTION', 'OEM', 'FREE', 'TRIAL'] as const;
export type LicenseType = (typeof LICENSE_TYPES)[number];

export const BILLING_PERIODS = ['ONE_TIME', 'MONTHLY', 'YEARLY'] as const;
export type BillingPeriod = (typeof BILLING_PERIODS)[number];

export const SOFTWARE_HISTORY_ACTIONS = [
  'CREATED',
  'UPDATED',
  'DEACTIVATED',
  'REACTIVATED',
  'INSTALLATION_ADDED',
  'INSTALLATION_REMOVED',
  'ATTACHMENT_ADDED',
  'ATTACHMENT_REMOVED',
  'RENEWED',
] as const;
export type SoftwareHistoryAction = (typeof SOFTWARE_HISTORY_ACTIONS)[number];

export type SoftwareAsset = {
  id: string;
  name: string;
  publisher: string;
  version: string | null;
  /** Null only on licences that predate teams. */
  teamId: string | null;
  category: SoftwareCategory;
  licenseType: LicenseType;
  /** Null = unlimited / site licence. */
  seats: number | null;
  licenseKey: string | null;
  purchaseDate: string | null;
  expiryDate: string | null;
  /** Contract term; both null = no term. */
  renewalInterval: number | null;
  renewalUnit: RecurrenceUnit | null;
  autoRenew: boolean;
  priceCents: number;
  billingPeriod: BillingPeriod;
  supplier: string | null;
  prextraInvoice: string | null;
  ownerType: OwnerType | null;
  ownerEmployee: string | null;
  ownerSector: Sector | null;
  notes: string | null;
  active: boolean;
  /** Seats in use = attributions (people and/or devices). */
  _count: { installations: number };
  /** Sum of seat-level prices (additive to priceCents, per billingPeriod). */
  seatCostCents: number;
  createdAt: string;
  updatedAt: string;
};

export type SoftwarePayload = {
  name: string;
  publisher: string;
  version?: string | null;
  teamId: string;
  category: SoftwareCategory;
  licenseType: LicenseType;
  seats?: number | null;
  licenseKey?: string | null;
  purchaseDate?: string | null;
  expiryDate?: string | null;
  renewalInterval?: number | null;
  renewalUnit?: RecurrenceUnit | null;
  autoRenew?: boolean;
  priceCents?: number;
  billingPeriod?: BillingPeriod;
  supplier?: string | null;
  prextraInvoice?: string | null;
  ownerType?: OwnerType | null;
  ownerEmployee?: string | null;
  ownerSector?: Sector | null;
  notes?: string | null;
};

export type SoftwareUpdatePayload = Partial<SoftwarePayload>;

export type SoftwareListFilters = {
  teamId?: string;
  withoutTeam?: boolean;
  category?: SoftwareCategory;
  licenseType?: LicenseType;
  active?: boolean;
  expired?: boolean;
  expiringWithinDays?: number;
  search?: string;
  page?: number;
  pageSize?: number;
};

export type SoftwareListResult = {
  items: SoftwareAsset[];
  total: number;
  page: number;
  pageSize: number;
};

/** A seat attribution: a person and/or a device. */
export type SoftwareInstallation = {
  id: string;
  softwareAssetId: string;
  assigneeName: string | null;
  physicalAssetId: string | null;
  installedAt: string | null;
  /** Seat-specific details; null = inherits from the licence. */
  purchaseDate: string | null;
  priceCents: number | null;
  licenseKey: string | null;
  notes: string | null;
  createdAt: string;
  physicalAsset: {
    id: string;
    identifier: string;
    typeId: string;
    brand: string;
    model: string;
    active: boolean;
  } | null;
};

export type InstallationPayload = {
  assigneeName?: string | null;
  physicalAssetId?: string | null;
  installedAt?: string | null;
  purchaseDate?: string | null;
  priceCents?: number | null;
  licenseKey?: string | null;
  notes?: string | null;
};

export type InstallationUpdatePayload = Omit<InstallationPayload, 'physicalAssetId'>;

/** Installation seen from the device side (physical asset "Logiciels" tab). */
export type DeviceSoftware = {
  id: string;
  softwareAssetId: string;
  physicalAssetId: string | null;
  assigneeName: string | null;
  installedAt: string | null;
  notes: string | null;
  softwareAsset: {
    id: string;
    name: string;
    publisher: string;
    version: string | null;
    category: SoftwareCategory;
    licenseType: LicenseType;
    expiryDate: string | null;
    active: boolean;
  };
};

export type SoftwareHistoryEvent = {
  id: string;
  softwareAssetId: string;
  actor: AssetHistoryActor;
  action: SoftwareHistoryAction;
  changes: AssetDiff;
  createdAt: string;
};

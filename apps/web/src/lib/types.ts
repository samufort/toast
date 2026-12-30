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

export type AssetPayload = Omit<PhysicalAsset, 'id' | 'active' | 'createdAt' | 'updatedAt'>;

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

export const ASSET_TASK_STATUSES = ['SCHEDULED', 'DONE', 'CANCELLED'] as const;
export type AssetTaskStatus = (typeof ASSET_TASK_STATUSES)[number];

export const RECURRENCE_UNITS = ['DAY', 'WEEK', 'MONTH', 'YEAR'] as const;
export type RecurrenceUnit = (typeof RECURRENCE_UNITS)[number];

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

export type AssetTypeTaskTemplate = {
  id: string;
  assetTypeId: string;
  name: string;
  description: string | null;
  teamId: string | null;
  recurrenceInterval: number | null;
  recurrenceUnit: RecurrenceUnit | null;
  /** Ordered labels of the actions to tick off, copied onto each activated task. */
  checklist: string[];
  order: number;
  createdAt: string;
  updatedAt: string;
};

/** Slice of a User that task endpoints embed as `assignee`. */
export type Assignee = {
  id: string;
  email: string;
  displayName: string | null;
};

/** One action to tick off while executing a task. `doneAt` null = not done yet. */
export type TaskChecklistItem = {
  id: string;
  label: string;
  doneAt: string | null;
  doneBy: Assignee | null;
};

export type AssetTask = {
  id: string;
  assetId: string;
  /** The asset's team applies when the task has none (see taskTeamId). */
  asset: { teamId: string | null };
  templateId: string | null;
  name: string;
  description: string | null;
  teamId: string | null;
  assigneeId: string | null;
  assignee: Assignee | null;
  recurrenceInterval: number | null;
  recurrenceUnit: RecurrenceUnit | null;
  /** ISO calendar date (YYYY-MM-DD) or null when the task has no deadline. */
  dueDate: string | null;
  /** ISO timestamp of the last DONE transition, or null. */
  lastDoneAt: string | null;
  status: AssetTaskStatus;
  active: boolean;
  /** In display order; ticks are cleared when a recurring task is re-armed. */
  checklist: TaskChecklistItem[];
  /** Present on every task read; number of execution notes. */
  _count?: { notes: number };
  createdAt: string;
  updatedAt: string;
};

export type TaskNoteAttachment = {
  id: string;
  noteId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
};

export type TaskNote = {
  id: string;
  taskId: string;
  authorId: string | null;
  author: Assignee | null;
  body: string | null;
  attachments: TaskNoteAttachment[];
  createdAt: string;
};

/** Row of the cross-asset task list — the task plus a slice of its asset. */
export type TaskListItem = AssetTask & {
  asset: {
    id: string;
    identifier: string;
    label: string | null;
    typeId: string;
    teamId: string | null;
    brand: string;
    model: string;
  };
};

export type TaskListFilters = {
  status?: AssetTaskStatus;
  teamId?: string;
  typeId?: string;
  assigneeId?: string;
  mine?: boolean;
  overdue?: boolean;
  dueAfter?: string;
  dueBefore?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

export type TaskListResult = {
  items: TaskListItem[];
  total: number;
  page: number;
  pageSize: number;
};

export type TaskTemplatePayload = {
  name: string;
  description?: string | null;
  teamId?: string | null;
  recurrenceInterval?: number | null;
  recurrenceUnit?: RecurrenceUnit | null;
  checklist?: string[];
  order?: number;
};

export type TaskTemplateUpdatePayload = Partial<TaskTemplatePayload>;

export type AssetTaskPayload = {
  templateId?: string;
  name?: string;
  description?: string | null;
  teamId?: string | null;
  assigneeId?: string | null;
  recurrenceInterval?: number | null;
  recurrenceUnit?: RecurrenceUnit | null;
  checklist?: string[];
  dueDate?: string | null;
};

export type AssetTaskUpdatePayload = {
  name?: string;
  description?: string | null;
  teamId?: string | null;
  recurrenceInterval?: number | null;
  recurrenceUnit?: RecurrenceUnit | null;
  checklist?: string[];
  dueDate?: string | null;
};

export type AssetTaskTransitionPayload = {
  status: AssetTaskStatus;
  notes?: string | null;
  dueDate?: string | null;
  /** « Suivi rapide »: e-mail the team's manager. DONE only. */
  followUp?: boolean;
};

/** Outcome of the « Suivi rapide » e-mail; the execution is recorded either way. */
export type FollowUpResult = 'SENT' | 'FAILED' | 'NOT_CONFIGURED';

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

// ---------- Software assets ----------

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
  teamId: string | null;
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

// ---------- Dashboard ----------

export type DashboardPhysical = {
  active: number;
  inactive: number;
  totalValueCents: number;
  addedLast30: number;
  byType: { typeId: string; label: string; count: number }[];
  bySector: { sector: Sector; count: number }[];
  employeeOwned: number;
  createdPerMonth: { month: string; count: number }[];
  warrantiesExpiring: {
    id: string;
    identifier: string;
    label: string | null;
    typeId: string;
    brand: string;
    model: string;
    warrantyEndDate: string;
  }[];
  expiredWarranties: number;
};

export type DashboardSoftware = {
  active: number;
  annualCostCents: number;
  oneTimeCents: number;
  byCategory: { category: SoftwareCategory; count: number; annualCostCents: number }[];
  expiring: { id: string; name: string; publisher: string; version: string | null; expiryDate: string; autoRenew: boolean }[];
  expiredCount: number;
  manualExpiring: number;
  seats: { id: string; name: string; seats: number; used: number }[];
  totalSeats: number;
  usedSeats: number;
  overAllocated: number;
};

export type DashboardTasks = {
  /** `team`: own tasks plus those of the teams open to the user. */
  scope: 'all' | 'team' | 'mine';
  overdue: number;
  dueThisWeek: number;
  dueThisMonth: number;
  noDueDate: number;
  unassigned: number | null;
  doneLast30: number;
  byTeam: { teamId: string | null; name: string; overdue: number; upcoming: number }[];
  mine: { overdue: number; upcoming: number } | null;
};

export type Dashboard = {
  generatedAt: string;
  months: number;
  physical: DashboardPhysical | null;
  software: DashboardSoftware | null;
  tasks: DashboardTasks | null;
};

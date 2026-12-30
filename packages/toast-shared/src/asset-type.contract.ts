import type { RecurrenceUnit } from './task.contract.js';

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

import type { AssetFieldKind, FieldDefOption } from '@abritek/toast-shared';

import { InvariantViolationError } from '../../shared/domain/domain-error';

/** PhysicalAsset built-in columns — admins cannot shadow these as custom-field keys. */
export const RESERVED_KEYS = new Set<string>([
  'id',
  'identifier',
  'type',
  'typeId',
  'brand',
  'model',
  'purchaseDate',
  'supplier',
  'priceCents',
  'active',
  'ownerType',
  'ownerEmployee',
  'ownerSector',
  'warrantyEndDate',
  'prextraInvoice',
  'serialNumber',
  'label',
  'customFields',
  'createdById',
  'createdAt',
  'updatedAt',
]);

const KEY_RE = /^[a-z][a-zA-Z0-9_]{0,47}$/;

export function assertValidKey(key: string): void {
  if (!KEY_RE.test(key)) {
    throw new InvariantViolationError(
      'La clé doit commencer par une minuscule et ne contenir que des lettres, chiffres ou « _ » (max 48 caractères).',
    );
  }
  if (RESERVED_KEYS.has(key)) {
    throw new InvariantViolationError(`La clé « ${key} » est réservée.`);
  }
}

const OPTION_VALUE_RE = /^[A-Za-z0-9_-]{1,64}$/;

const ACCENT_RE = new RegExp('[̀-ͯ]', 'g');

/**
 * Strip accents, uppercase, collapse non-alphanum to `_`. Used to produce the
 * internal `key` for a newly-created AssetType from its display label.
 * Returns `''` if the label has no alphanumeric content — caller must handle.
 */
export function slugifyKey(label: string): string {
  return label
    .normalize('NFD')
    .replace(ACCENT_RE, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

export function normalizeOptions(kind: AssetFieldKind, raw: unknown): FieldDefOption[] {
  if (kind !== 'SELECT') return [];

  if (!Array.isArray(raw) || raw.length === 0) {
    throw new InvariantViolationError(
      'Une liste d’options non vide est requise pour le type SELECT.',
    );
  }

  const seen = new Set<string>();
  const out: FieldDefOption[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) {
      throw new InvariantViolationError('Chaque option doit être un objet { value, label }.');
    }
    const { value, label } = item as Record<string, unknown>;
    if (typeof value !== 'string' || !OPTION_VALUE_RE.test(value)) {
      throw new InvariantViolationError(
        'La « value » d’une option doit être une chaîne (1-64 car., A-Z, 0-9, _ ou -).',
      );
    }
    if (typeof label !== 'string' || label.trim().length === 0 || label.length > 128) {
      throw new InvariantViolationError(
        'Le « label » d’une option doit être une chaîne (1-128 caractères).',
      );
    }
    if (seen.has(value)) {
      throw new InvariantViolationError(`Valeurs d’option en double : « ${value} ».`);
    }
    seen.add(value);
    out.push({ value, label: label.trim() });
  }
  return out;
}

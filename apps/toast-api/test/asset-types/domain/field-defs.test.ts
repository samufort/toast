import { assertValidKey, normalizeOptions, slugifyKey } from '@/asset-types/domain/field-defs';

it('builds a type key from its label', () => {
  expect(slugifyKey('Pont élévateur (atelier)')).toBe('PONT_ELEVATEUR_ATELIER');
  expect(slugifyKey('!!!')).toBe('');
});

it('refuses malformed and reserved field keys', () => {
  expect(() => assertValidKey('capacity')).not.toThrow();
  expect(() => assertValidKey('Capacity')).toThrow(/minuscule/);
  expect(() => assertValidKey('serialNumber')).toThrow(/réservée/);
});

it('keeps options for SELECT fields only', () => {
  const options = [{ value: 'a', label: ' A ' }];
  expect(normalizeOptions('SELECT', options)).toEqual([{ value: 'a', label: 'A' }]);
  expect(normalizeOptions('TEXT', options)).toEqual([]);
  expect(() => normalizeOptions('SELECT', [])).toThrow(/non vide/);
  expect(() => normalizeOptions('SELECT', [...options, ...options])).toThrow(/double/);
});

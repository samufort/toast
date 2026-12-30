import { InvariantViolationError } from '@/shared/domain/domain-error';
import { addRecurrence, normalizeRecurrence, toDateOnly } from '@/shared/domain/recurrence';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe('addRecurrence', () => {
  it.each([
    ['2026-12-30', 3, 'DAY', '2027-01-02'],
    ['2026-12-30', 2, 'WEEK', '2027-01-13'],
    ['2027-01-31', 1, 'MONTH', '2027-02-28'],
    ['2028-02-29', 1, 'YEAR', '2029-02-28'],
  ] as const)('%s + %i %s = %s', (from, interval, unit, expected) => {
    expect(addRecurrence(day(from), interval, unit)).toEqual(day(expected));
  });
});

describe('normalizeRecurrence', () => {
  it('accepts both parts or neither', () => {
    expect(normalizeRecurrence(3, 'MONTH')).toEqual({ interval: 3, unit: 'MONTH' });
    expect(normalizeRecurrence(undefined, null)).toEqual({ interval: null, unit: null });
  });

  it('rejects half a recurrence and an interval below 1', () => {
    expect(() => normalizeRecurrence(3, null)).toThrow(InvariantViolationError);
    expect(() => normalizeRecurrence(null, 'DAY')).toThrow(InvariantViolationError);
    expect(() => normalizeRecurrence(0, 'DAY')).toThrow(InvariantViolationError);
  });
});

it('toDateOnly drops the time', () => {
  expect(toDateOnly('2026-12-30T18:45:00.000Z')).toEqual(day('2026-12-30'));
});

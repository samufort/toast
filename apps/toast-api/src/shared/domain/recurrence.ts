import { BadRequestException } from '@nestjs/common';
import { RecurrenceUnit } from '@prisma/client';

/**
 * Recurrence is structured: both `interval` and `unit` must be set together
 * (a real schedule) or both null (a one-off task). Returns the normalized
 * pair to write back, throws BadRequest if only one side is provided.
 */
export function normalizeRecurrence(
  interval: number | null | undefined,
  unit: RecurrenceUnit | null | undefined,
): { interval: number | null; unit: RecurrenceUnit | null } {
  const hasInterval = interval !== null && interval !== undefined;
  const hasUnit = unit !== null && unit !== undefined;

  if (hasInterval && !hasUnit) {
    throw new BadRequestException(
      'Une unité de récurrence est requise lorsqu’un intervalle est défini.',
    );
  }
  if (hasUnit && !hasInterval) {
    throw new BadRequestException(
      'Un intervalle de récurrence est requis lorsqu’une unité est définie.',
    );
  }
  if (hasInterval && (interval as number) < 1) {
    throw new BadRequestException('L’intervalle de récurrence doit être ≥ 1.');
  }
  return {
    interval: hasInterval ? (interval as number) : null,
    unit: hasUnit ? (unit as RecurrenceUnit) : null,
  };
}

/**
 * Calendar-date helpers. `@db.Date` columns round-trip through Prisma as JS
 * Dates at UTC midnight, so all date-only math here is done in UTC to avoid
 * off-by-one shifts around the server's local midnight.
 */
export function todayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/** Parse an ISO `YYYY-MM-DD` (or full ISO) string into a UTC-midnight Date. */
export function toDateOnly(value: string | Date): Date {
  const d = value instanceof Date ? value : new Date(value);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Advance a date-only value by one recurrence period. Month/year steps clamp
 * to the last day of the target month (Jan 31 + 1 month → Feb 28/29).
 */
export function addRecurrence(from: Date, interval: number, unit: RecurrenceUnit): Date {
  const y = from.getUTCFullYear();
  const m = from.getUTCMonth();
  const d = from.getUTCDate();
  switch (unit) {
    case RecurrenceUnit.DAY:
      return new Date(Date.UTC(y, m, d + interval));
    case RecurrenceUnit.WEEK:
      return new Date(Date.UTC(y, m, d + interval * 7));
    case RecurrenceUnit.MONTH:
      return addMonthsClamped(y, m, d, interval);
    case RecurrenceUnit.YEAR:
      return addMonthsClamped(y, m, d, interval * 12);
  }
}

function addMonthsClamped(y: number, m: number, d: number, months: number): Date {
  const target = new Date(Date.UTC(y, m + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d, lastDay)),
  );
}

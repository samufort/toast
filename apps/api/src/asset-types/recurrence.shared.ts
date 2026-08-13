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

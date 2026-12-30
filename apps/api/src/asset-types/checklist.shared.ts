import { applyDecorators } from '@nestjs/common';
import { ArrayMaxSize, IsArray, IsString, MaxLength } from 'class-validator';

const MAX_ACTIONS = 50;
const MAX_LABEL_LENGTH = 200;

/** DTO rule for a checklist: an ordered list of action labels. */
export function IsChecklist() {
  return applyDecorators(
    IsArray(),
    ArrayMaxSize(MAX_ACTIONS, {
      message: `Une liste d’actions peut contenir au maximum ${MAX_ACTIONS} actions.`,
    }),
    IsString({ each: true }),
    MaxLength(MAX_LABEL_LENGTH, {
      each: true,
      message: `Chaque action doit contenir au maximum ${MAX_LABEL_LENGTH} caractères.`,
    }),
  );
}

/** Trim labels and drop the empty ones; order is preserved. */
export function normalizeChecklist(labels: string[] | undefined): string[] {
  return (labels ?? []).map((l) => l.trim()).filter(Boolean);
}

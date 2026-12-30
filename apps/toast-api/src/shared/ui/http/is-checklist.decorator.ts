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

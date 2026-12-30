import type { AssetTask, TaskChecklistItem } from '@abritek/toast-shared';

/** The editors use one action per line. */
export function parseChecklist(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

export function checklistToText(labels: string[]): string {
  return labels.join('\n');
}

export function checklistProgress(items: TaskChecklistItem[]): {
  done: number;
  total: number;
  remaining: number;
} {
  const done = items.filter((i) => i.doneAt).length;
  return { done, total: items.length, remaining: items.length - done };
}

/** Why « Effectuée » is blocked, or null when every action is ticked. Same rule as the API. */
export function checklistBlocker(items: TaskChecklistItem[]): string | null {
  const { remaining } = checklistProgress(items);
  if (remaining === 0) return null;
  return remaining === 1 ? 'Il reste 1 action à cocher' : `Il reste ${remaining} actions à cocher`;
}

/** Copy of the task with one checklist item replaced. */
export function withChecklistItem<T extends AssetTask>(task: T, item: TaskChecklistItem): T {
  return { ...task, checklist: task.checklist.map((i) => (i.id === item.id ? item : i)) };
}

/** Trim labels and drop the empty ones; order is preserved. */
export function normalizeChecklist(labels: string[] | undefined): string[] {
  return (labels ?? []).map((l) => l.trim()).filter(Boolean);
}

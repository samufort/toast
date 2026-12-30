import { DUE_STATE_LABEL, dueState, formatDate } from '@/shared/labels';
import type { AssetTaskStatus } from '@abritek/toast-shared';
import { Badge } from '@/shared/ui/Badge';

/**
 * Renders a task deadline with a tone that reflects urgency:
 * overdue → danger, today/soon → warning, later → plain date, none → muted dash.
 */
export function DueBadge({
  dueDate,
  status,
}: {
  dueDate: string | null;
  status: AssetTaskStatus;
}) {
  const state = dueState(dueDate, status);
  if (!dueDate) return <span className="muted">Aucune échéance</span>;
  if (state === 'none' || state === 'later') {
    return <span>Échéance : {formatDate(dueDate)}</span>;
  }
  return (
    <span className="due">
      <Badge tone={state === 'overdue' ? 'danger' : 'warning'}>
        {DUE_STATE_LABEL[state]}
      </Badge>
      <span>{formatDate(dueDate)}</span>
    </span>
  );
}

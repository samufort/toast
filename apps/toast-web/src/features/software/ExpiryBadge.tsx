import { expiryState, formatDate } from '@/shared/labels';
import { Badge } from '@/shared/ui/Badge';

/**
 * Licence expiry with urgency tone: expired → danger, ≤30 days → warning.
 * With `autoRenew` the date is informational (the vendor renews), so the tone
 * stays neutral and the label says so instead of alarming.
 */
export function ExpiryBadge({
  expiryDate,
  autoRenew = false,
}: {
  expiryDate: string | null;
  autoRenew?: boolean;
}) {
  if (!expiryDate) return <span className="muted">—</span>;
  const state = expiryState(expiryDate);
  if (autoRenew) {
    return (
      <span className="due">
        <Badge tone="neutral">Renouv. auto</Badge>
        <span>{formatDate(expiryDate)}</span>
      </span>
    );
  }
  if (state === 'later' || state === 'none') return <span>{formatDate(expiryDate)}</span>;
  return (
    <span className="due">
      <Badge tone={state === 'expired' ? 'danger' : 'warning'}>
        {state === 'expired' ? 'Expirée' : 'Expire bientôt'}
      </Badge>
      <span>{formatDate(expiryDate)}</span>
    </span>
  );
}

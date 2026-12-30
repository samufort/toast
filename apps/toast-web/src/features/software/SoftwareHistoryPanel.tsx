import { useEffect, useState } from 'react';

import type { AssetHistoryActor, SoftwareHistoryEvent } from '@abritek/toast-shared';

import { useTeams } from '@/features/teams';
import { getSoftwareHistory } from '@/shared/api/api';
import {
  formatDateTime,
  formatSoftwareValue,
  SOFTWARE_FIELD_LABEL,
  SOFTWARE_HISTORY_ACTION_LABEL,
} from '@/shared/labels';

function actorName(actor: AssetHistoryActor): string {
  if (!actor) return 'Système';
  return actor.displayName ?? actor.email;
}

export function SoftwareHistoryPanel({
  softwareId,
  refreshKey = 0,
}: {
  softwareId: string;
  refreshKey?: number;
}) {
  const [events, setEvents] = useState<SoftwareHistoryEvent[] | null>(null);
  const { byId: teamById } = useTeams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEvents(null);
    setError(null);
    getSoftwareHistory(softwareId)
      .then(setEvents)
      .catch((e) => setError((e as Error).message));
  }, [softwareId, refreshKey]);

  return (
    <section className="form-section">
      <div className="form-section__title">Historique</div>
      {error && <div className="banner banner--error">{error}</div>}
      {!events && !error && (
        <div className="empty">
          <span className="spinner" />
        </div>
      )}
      {events && (
        <ul className="timeline">
          {events.map((ev) => (
            <li key={ev.id} className="timeline__item">
              <div className="timeline__head">
                <span className={`timeline__action timeline__action--${ev.action.toLowerCase()}`}>
                  {SOFTWARE_HISTORY_ACTION_LABEL[ev.action]}
                </span>
                <span className="timeline__meta">
                  par {actorName(ev.actor)} · {formatDateTime(ev.createdAt)}
                </span>
              </div>
              {Object.keys(ev.changes ?? {}).length > 0 && (
                <ul className="timeline__diff">
                  {Object.entries(ev.changes).map(([field, { from, to }]) => (
                    <li key={field}>
                      <span className="timeline__field">
                        {SOFTWARE_FIELD_LABEL[field] ?? field}
                      </span>
                      {' : '}
                      <span className="timeline__from">
                        {formatSoftwareValue(field, from, teamById)}
                      </span>
                      {' → '}
                      <span className="timeline__to">
                        {formatSoftwareValue(field, to, teamById)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

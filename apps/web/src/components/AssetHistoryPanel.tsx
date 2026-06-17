import { useEffect, useState } from 'react';
import { getAssetHistory } from '../lib/api';
import {
  ASSET_FIELD_LABEL,
  ASSET_HISTORY_ACTION_LABEL,
  formatAssetValue,
  formatDateTime,
} from '../lib/labels';
import type { AssetHistoryActor, AssetHistoryEvent } from '../lib/types';

function actorName(actor: AssetHistoryActor): string {
  if (!actor) return 'Système';
  return actor.displayName ?? actor.email;
}

type Props = {
  assetId: string;
  /** Used as fallback for the creation entry on legacy assets without history rows. */
  assetCreatedAt: string;
};

export function AssetHistoryPanel({ assetId, assetCreatedAt }: Props) {
  const [events, setEvents] = useState<AssetHistoryEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEvents(null);
    setError(null);
    getAssetHistory(assetId)
      .then(setEvents)
      .catch((e) => setError((e as Error).message));
  }, [assetId]);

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
          {events.map((event) => (
            <li key={event.id} className="timeline__item">
              <div className="timeline__head">
                <span
                  className={`timeline__action timeline__action--${event.action.toLowerCase()}`}
                >
                  {ASSET_HISTORY_ACTION_LABEL[event.action]}
                </span>
                <span className="timeline__meta">
                  par {actorName(event.actor)} · {formatDateTime(event.createdAt)}
                </span>
              </div>
              {event.action === 'UPDATED' &&
                Object.keys(event.changes).length > 0 && (
                  <ul className="timeline__diff">
                    {Object.entries(event.changes).map(([field, { from, to }]) => (
                      <li key={field}>
                        <span className="timeline__field">
                          {ASSET_FIELD_LABEL[field] ?? field}
                        </span>
                        {' : '}
                        <span className="timeline__from">
                          {formatAssetValue(field, from)}
                        </span>
                        {' → '}
                        <span className="timeline__to">
                          {formatAssetValue(field, to)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
            </li>
          ))}
          {!events.some((e) => e.action === 'CREATED') && (
            <li className="timeline__item">
              <div className="timeline__head">
                <span className="timeline__action timeline__action--created">
                  Créé
                </span>
                <span className="timeline__meta">· {formatDateTime(assetCreatedAt)}</span>
              </div>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

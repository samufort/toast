import { useEffect, useMemo, useState } from 'react';
import { getAssetHistory } from '@/shared/api/api';
import {
  ASSET_HISTORY_ACTION_LABEL,
  fieldLabel,
  formatAssetValue,
  formatDateTime,
} from '@/shared/labels';
import { useAssetTypes } from '@/features/asset-types';
import { useTeams } from '@/features/teams';
import type {
  AssetHistoryActor,
  AssetHistoryEvent,
  AssetTypeFieldDef,
} from '@abritek/toast-shared';

function actorName(actor: AssetHistoryActor): string {
  if (!actor) return 'Système';
  return actor.displayName ?? actor.email;
}

type Props = {
  assetId: string;
  /** Used as fallback for the creation entry on legacy assets without history rows. */
  assetCreatedAt: string;
  /** Field defs for the asset's current type — drives custom-field labels and value formatting. */
  customDefs: AssetTypeFieldDef[];
  /** Bumped by the parent to force a refetch (e.g. after a task transition). */
  refreshKey?: number;
};

const TASK_ACTIONS = new Set([
  'TASK_SCHEDULED',
  'TASK_DONE',
  'TASK_CANCELLED',
  'TASK_ASSIGNED',
  'TASK_NOTE_ADDED',
  'TASK_NOTE_REMOVED',
]);

export function AssetHistoryPanel({
  assetId,
  assetCreatedAt,
  customDefs,
  refreshKey = 0,
}: Props) {
  const [events, setEvents] = useState<AssetHistoryEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { byId: typeById, byKey: typeByKey } = useAssetTypes();
  const { byId: teamById } = useTeams();

  const defByKey = useMemo(
    () => new Map(customDefs.map((d) => [d.key, d])),
    [customDefs],
  );

  useEffect(() => {
    setEvents(null);
    setError(null);
    getAssetHistory(assetId)
      .then(setEvents)
      .catch((e) => setError((e as Error).message));
  }, [assetId, refreshKey]);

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

              {TASK_ACTIONS.has(event.action) && event.task && (
                <div className="timeline__diff">
                  <span className="timeline__task">{event.task.name}</span>
                  {event.task.teamId && teamById.get(event.task.teamId) && (
                    <span className="timeline__meta">
                      {' · '}
                      {teamById.get(event.task.teamId)?.name}
                    </span>
                  )}
                </div>
              )}

              {event.notes && <div className="timeline__notes">« {event.notes} »</div>}

              {Object.keys(event.changes ?? {}).length > 0 && (
                  <ul className="timeline__diff">
                    {Object.entries(event.changes).map(([field, { from, to }]) => (
                      <li key={field}>
                        <span className="timeline__field">
                          {fieldLabel(field, defByKey)}
                        </span>
                        {' : '}
                        <span className="timeline__from">
                          {formatAssetValue(field, from, defByKey, typeById, typeByKey)}
                        </span>
                        {' → '}
                        <span className="timeline__to">
                          {formatAssetValue(field, to, defByKey, typeById, typeByKey)}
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

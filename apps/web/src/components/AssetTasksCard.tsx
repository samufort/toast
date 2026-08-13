import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  createAssetTask,
  deleteAssetTask,
  getAssetTaskHistory,
  listAssetTasks,
  listTaskTemplates,
  transitionAssetTask,
} from '../lib/api';
import {
  ASSET_HISTORY_ACTION_LABEL,
  ASSET_TASK_STATUS_LABEL,
  RECURRENCE_UNIT_OPTIONS,
  formatDateTime,
  formatRecurrence,
} from '../lib/labels';
import type {
  AssetTask,
  AssetTaskHistoryEvent,
  AssetTaskStatus,
  AssetTypeTaskTemplate,
  RecurrenceUnit,
} from '../lib/types';
import { Badge } from './Badge';
import { Combobox } from './Combobox';
import { Field } from './Field';
import { useTeams } from '../lib/teams-context';

type Props = {
  assetId: string;
  typeId: string;
  canManage: boolean;
  /** Bumped to force the parent's history panel to refetch after a task transition. */
  onHistoryShouldRefresh?: () => void;
};

function statusTone(status: AssetTaskStatus): 'neutral' | 'success' | 'warning' | 'danger' {
  switch (status) {
    case 'SCHEDULED':
      return 'warning';
    case 'DONE':
      return 'success';
    case 'CANCELLED':
      return 'neutral';
  }
}

export function AssetTasksCard({
  assetId,
  typeId,
  canManage,
  onHistoryShouldRefresh,
}: Props) {
  const { byId: teamById } = useTeams();
  const [tasks, setTasks] = useState<AssetTask[]>([]);
  const [templates, setTemplates] = useState<AssetTypeTaskTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [t, tpl] = await Promise.all([
        listAssetTasks(assetId),
        listTaskTemplates(typeId),
      ]);
      setTasks(t);
      setTemplates(tpl);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [assetId, typeId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const usedTemplateIds = useMemo(
    () => new Set(tasks.map((t) => t.templateId).filter(Boolean) as string[]),
    [tasks],
  );
  const suggestions = useMemo(
    () =>
      [...templates]
        .filter((t) => !usedTemplateIds.has(t.id))
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)),
    [templates, usedTemplateIds],
  );

  const onActivate = async (templateId: string) => {
    setError(null);
    try {
      const task = await createAssetTask(assetId, { templateId });
      setTasks((list) => [...list, task]);
      onHistoryShouldRefresh?.();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const onCreateAdHoc = async (payload: {
    name: string;
    teamId?: string | null;
    recurrenceInterval?: number | null;
    recurrenceUnit?: RecurrenceUnit | null;
    description?: string;
  }) => {
    setError(null);
    try {
      const task = await createAssetTask(assetId, {
        name: payload.name,
        teamId: payload.teamId ?? null,
        recurrenceInterval: payload.recurrenceInterval ?? null,
        recurrenceUnit: payload.recurrenceUnit ?? null,
        description: payload.description || null,
      });
      setTasks((list) => [...list, task]);
      onHistoryShouldRefresh?.();
    } catch (e) {
      setError((e as Error).message);
      throw e;
    }
  };

  const onTransition = async (
    taskId: string,
    status: AssetTaskStatus,
    notes: string | null,
  ) => {
    setError(null);
    try {
      const updated = await transitionAssetTask(taskId, { status, notes });
      setTasks((list) => list.map((t) => (t.id === taskId ? updated : t)));
      onHistoryShouldRefresh?.();
    } catch (e) {
      setError((e as Error).message);
      throw e;
    }
  };

  const onRemove = async (taskId: string) => {
    if (!confirm('Retirer cette tâche de l’actif ?')) return;
    setError(null);
    try {
      await deleteAssetTask(taskId);
      setTasks((list) => list.filter((t) => t.id !== taskId));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <section className="form-section">
      {error && <div className="banner banner--error">{error}</div>}

      {loading ? (
        <div className="empty">
          <span className="spinner" />
        </div>
      ) : (
        <>
          {tasks.length === 0 ? (
            <p className="muted">Aucune tâche active sur cet actif.</p>
          ) : (
            <ul className="task-list">
              {tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  teamName={task.teamId ? teamById.get(task.teamId)?.name ?? null : null}
                  canManage={canManage}
                  onTransition={(status, notes) => onTransition(task.id, status, notes)}
                  onRemove={() => onRemove(task.id)}
                />
              ))}
            </ul>
          )}

          {canManage && suggestions.length > 0 && (
            <div className="task-suggestions">
              <div className="form-section__title">Suggestions du type</div>
              <ul className="task-list">
                {suggestions.map((tpl) => (
                  <li key={tpl.id} className="task-suggestion">
                    <div className="task-suggestion__head">
                      <strong>{tpl.name}</strong>
                      <span className="task-meta">
                        {[
                          tpl.teamId ? teamById.get(tpl.teamId)?.name : null,
                          formatRecurrence(tpl.recurrenceInterval, tpl.recurrenceUnit),
                        ]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </span>
                    </div>
                    {tpl.description && (
                      <p className="task-description">{tpl.description}</p>
                    )}
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => void onActivate(tpl.id)}
                    >
                      Activer
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {canManage && <AdHocTaskForm onCreate={onCreateAdHoc} />}
        </>
      )}
    </section>
  );
}

function TaskRow({
  task,
  teamName,
  canManage,
  onTransition,
  onRemove,
}: {
  task: AssetTask;
  teamName: string | null;
  canManage: boolean;
  onTransition: (status: AssetTaskStatus, notes: string | null) => Promise<void>;
  onRemove: () => Promise<void> | void;
}) {
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const doTransition = async (status: AssetTaskStatus) => {
    setBusy(true);
    try {
      await onTransition(status, notes.trim() || null);
      setNotes('');
    } catch {
      /* parent surfaced the error */
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="task-card">
      <div className="task-card__head">
        <div>
          <strong>{task.name}</strong>
          <div className="task-meta">
            {[teamName, formatRecurrence(task.recurrenceInterval, task.recurrenceUnit)]
              .filter(Boolean)
              .join(' · ') || '—'}
          </div>
        </div>
        <Badge tone={statusTone(task.status)}>
          {ASSET_TASK_STATUS_LABEL[task.status]}
        </Badge>
      </div>
      {task.description && <p className="task-description">{task.description}</p>}

      {canManage && (
        <>
          <textarea
            className="textarea textarea--inline"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (optionnel) — jointes à la prochaine action"
          />
          <div className="task-card__actions">
            <div className="task-card__transitions">
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                disabled={busy || task.status === 'SCHEDULED'}
                onClick={() => void doTransition('SCHEDULED')}
              >
                Planifier
              </button>
              <button
                type="button"
                className="btn btn--success btn--sm"
                disabled={busy || task.status === 'DONE'}
                onClick={() => void doTransition('DONE')}
              >
                Marquer effectuée
              </button>
              <button
                type="button"
                className="btn btn--danger btn--sm"
                disabled={busy || task.status === 'CANCELLED'}
                onClick={() => void doTransition('CANCELLED')}
              >
                Annuler
              </button>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={busy}
              onClick={() => void onRemove()}
            >
              Retirer
            </button>
          </div>
        </>
      )}

      <button
        type="button"
        className="btn btn--ghost btn--sm task-history-toggle"
        onClick={() => setHistoryOpen((v) => !v)}
      >
        {historyOpen ? '▾ Masquer l’historique' : '▸ Voir l’historique'}
      </button>
      {historyOpen && <TaskHistory taskId={task.id} />}
    </li>
  );
}

function TaskHistory({ taskId }: { taskId: string }) {
  const [events, setEvents] = useState<AssetTaskHistoryEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEvents(null);
    setError(null);
    getAssetTaskHistory(taskId)
      .then(setEvents)
      .catch((e) => setError((e as Error).message));
  }, [taskId]);

  if (error) return <div className="banner banner--error">{error}</div>;
  if (!events) {
    return (
      <div className="empty">
        <span className="spinner" />
      </div>
    );
  }
  if (events.length === 0) {
    return <p className="muted">Aucun événement enregistré pour cette tâche.</p>;
  }

  return (
    <ul className="timeline task-history">
      {events.map((ev) => (
        <li key={ev.id} className="timeline__item">
          <div className="timeline__head">
            <span
              className={`timeline__action timeline__action--${ev.action.toLowerCase()}`}
            >
              {ASSET_HISTORY_ACTION_LABEL[ev.action]}
            </span>
            <span className="timeline__meta">
              par {ev.actor?.displayName ?? ev.actor?.email ?? 'Système'} ·{' '}
              {formatDateTime(ev.createdAt)}
            </span>
          </div>
          {ev.notes && <div className="timeline__notes">« {ev.notes} »</div>}
        </li>
      ))}
    </ul>
  );
}

function AdHocTaskForm({
  onCreate,
}: {
  onCreate: (payload: {
    name: string;
    teamId?: string | null;
    recurrenceInterval?: number | null;
    recurrenceUnit?: RecurrenceUnit | null;
    description?: string;
  }) => Promise<void>;
}) {
  const { teams } = useTeams();
  const teamOptions = useMemo(
    () => teams.map((t) => ({ value: t.id, label: t.name })),
    [teams],
  );
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [teamId, setTeamId] = useState<string>('');
  const [interval, setInterval] = useState<string>('');
  const [unit, setUnit] = useState<RecurrenceUnit | ''>('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!open) {
    return (
      <button
        type="button"
        className="btn btn--ghost btn--sm task-adhoc-toggle"
        onClick={() => setOpen(true)}
      >
        + Ajouter une tâche ad-hoc
      </button>
    );
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const intervalNum = interval ? Number(interval) : null;
    if ((intervalNum && !unit) || (!intervalNum && unit)) {
      setLocalError('Indiquez à la fois l’intervalle et l’unité, ou laissez les deux vides.');
      return;
    }
    setLocalError(null);
    setBusy(true);
    try {
      await onCreate({
        name: name.trim(),
        teamId: teamId || null,
        recurrenceInterval: intervalNum,
        recurrenceUnit: unit || null,
        description: description.trim(),
      });
      setName('');
      setTeamId('');
      setInterval('');
      setUnit('');
      setDescription('');
      setOpen(false);
    } catch {
      /* parent surfaced the error */
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="task-adhoc-form" onSubmit={onSubmit}>
      <div className="form-section__title">Nouvelle tâche ad-hoc</div>
      {localError && <div className="banner banner--error">{localError}</div>}
      <div className="field-row--3 field-row">
        <Field label="Nom" required>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={128}
          />
        </Field>
        <Field label="Équipe">
          <Combobox<string>
            value={teamId}
            onChange={(v) => setTeamId(v)}
            options={teamOptions}
            placeholder="Choisir une équipe…"
            emptyText="Aucune équipe — créez-en une via Équipes"
          />
        </Field>
        <Field label="Récurrence">
          <div className="recurrence-inputs">
            <input
              type="number"
              min={1}
              className="input input--mini"
              value={interval}
              placeholder="Tous les…"
              onChange={(e) => setInterval(e.target.value)}
            />
            <Combobox<RecurrenceUnit>
              value={unit}
              onChange={(v) => setUnit(v)}
              options={RECURRENCE_UNIT_OPTIONS}
              placeholder="unité"
            />
          </div>
        </Field>
      </div>
      <Field label="Description">
        <textarea
          className="textarea"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
        />
      </Field>
      <div className="form-actions">
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => setOpen(false)}
          disabled={busy}
        >
          Annuler
        </button>
        <div className="form-actions__right">
          <button type="submit" className="btn btn--primary btn--sm" disabled={busy}>
            {busy ? 'Ajout…' : 'Créer la tâche'}
          </button>
        </div>
      </div>
    </form>
  );
}

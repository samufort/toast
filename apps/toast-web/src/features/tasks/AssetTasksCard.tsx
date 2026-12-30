import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';

import type {
  AssetTask,
  AssetTaskHistoryEvent,
  AssetTaskStatus,
  AssetType,
  AssetTypeFieldDef,
  AssetTypeTaskTemplate,
  RecurrenceUnit,
  TaskChecklistItem,
  Team,
} from '@abritek/toast-shared';

import { useAuth } from '@/features/auth';
import { useTeams } from '@/features/teams';
import {
  assignAssetTask,
  createAssetTask,
  deleteAssetTask,
  getAssetTaskHistory,
  listAssetTasks,
  listTaskTemplates,
  transitionAssetTask,
} from '@/shared/api/api';
import {
  ASSET_HISTORY_ACTION_LABEL,
  ASSET_TASK_STATUS_LABEL,
  fieldLabel,
  followUpProblem,
  formatAssetValue,
  formatDateTime,
  formatRecurrence,
  RECURRENCE_UNIT_OPTIONS,
} from '@/shared/labels';
import { Badge } from '@/shared/ui/Badge';
import { Combobox } from '@/shared/ui/Combobox';
import { useConfirm } from '@/shared/ui/confirm-context';
import { DateInput } from '@/shared/ui/DateInput';
import { Field } from '@/shared/ui/Field';
import { useToast } from '@/shared/ui/toast-context';

import { useAssignees } from './assignees-context';
import { checklistBlocker, parseChecklist, withChecklistItem } from './checklist';
import { DueBadge } from './DueBadge';
import { taskTeamId, useTaskAccess } from './task-access';
import { ChecklistTextarea, TaskChecklist, TaskChecklistEditor } from './TaskChecklist';
import { FollowUpCheckbox, TaskAssigneeControl } from './TaskExecution';
import { TaskNotesPanel } from './TaskNotesPanel';

type Props = {
  assetId: string;
  typeId: string;
  /** Applies to a new task that isn't given a team. */
  assetTeamId: string | null;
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

export function AssetTasksCard({ assetId, typeId, assetTeamId, onHistoryShouldRefresh }: Props) {
  const { byId: teamById } = useTeams();
  const { user } = useAuth();
  const { canAct, canManage, canManageTeam } = useTaskAccess();
  const toast = useToast();
  const confirm = useConfirm();
  const [tasks, setTasks] = useState<AssetTask[]>([]);
  const [templates, setTemplates] = useState<AssetTypeTaskTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [t, tpl] = await Promise.all([listAssetTasks(assetId), listTaskTemplates(typeId)]);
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
        .filter((t) => !usedTemplateIds.has(t.id) && canManageTeam(t.teamId ?? assetTeamId))
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)),
    [templates, usedTemplateIds, canManageTeam, assetTeamId],
  );

  const onActivate = async (templateId: string) => {
    setError(null);
    try {
      const task = await createAssetTask(assetId, { templateId });
      setTasks((list) => [...list, task]);
      toast.success(`Tâche « ${task.name} » activée.`);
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
    checklist?: string[];
    dueDate?: string | null;
    assigneeId?: string | null;
  }) => {
    setError(null);
    try {
      const task = await createAssetTask(assetId, {
        name: payload.name,
        teamId: payload.teamId ?? null,
        assigneeId: payload.assigneeId ?? null,
        recurrenceInterval: payload.recurrenceInterval ?? null,
        recurrenceUnit: payload.recurrenceUnit ?? null,
        description: payload.description || null,
        checklist: payload.checklist,
        dueDate: payload.dueDate,
      });
      setTasks((list) => [...list, task]);
      toast.success(`Tâche « ${task.name} » créée.`);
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
    dueDate: string | null | undefined,
    followUp: boolean,
  ) => {
    setError(null);
    setWarning(null);
    try {
      const updated = await transitionAssetTask(taskId, { status, notes, dueDate, followUp });
      setWarning(followUpProblem(updated.followUp));
      toast.success(
        status === 'DONE'
          ? updated.recurrenceInterval
            ? 'Exécution enregistrée, prochaine occurrence planifiée.'
            : 'Tâche marquée effectuée.'
          : status === 'CANCELLED'
            ? 'Tâche annulée.'
            : 'Tâche planifiée.',
      );
      // The list is ordered by due date; re-sort locally so a re-armed task moves.
      setTasks((list) =>
        list
          .map((t) => (t.id === taskId ? updated : t))
          .sort(
            (a, b) =>
              (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') ||
              a.createdAt.localeCompare(b.createdAt),
          ),
      );
      onHistoryShouldRefresh?.();
    } catch (e) {
      setError((e as Error).message);
      throw e;
    }
  };

  const onAssign = async (taskId: string, assigneeId: string | null) => {
    setError(null);
    try {
      const updated = await assignAssetTask(taskId, assigneeId);
      setTasks((list) => list.map((t) => (t.id === taskId ? updated : t)));
      toast.success(assigneeId ? 'Tâche assignée.' : 'Assignation retirée.');
      onHistoryShouldRefresh?.();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const onRemove = async (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    const ok = await confirm({
      title: 'Retirer cette tâche de l’actif ?',
      message: task
        ? `« ${task.name} » ne sera plus suivie. Son historique reste consultable.`
        : undefined,
      confirmLabel: 'Retirer',
    });
    if (!ok) return;
    setError(null);
    try {
      await deleteAssetTask(taskId);
      setTasks((list) => list.filter((t) => t.id !== taskId));
      toast.success('Tâche retirée.');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <section className="form-section">
      {error && <div className="banner banner--error">{error}</div>}
      {warning && <div className="banner banner--warning">{warning}</div>}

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
                  teamName={teamById.get(taskTeamId(task) ?? '')?.name ?? null}
                  canManage={canManage(task)}
                  canAct={canAct(task)}
                  currentUserId={user?.id ?? null}
                  templateChecklist={
                    templates.find((tpl) => tpl.id === task.templateId)?.checklist ?? []
                  }
                  onChecklistItemChanged={(item) =>
                    setTasks((list) =>
                      list.map((t) => (t.id === task.id ? withChecklistItem(t, item) : t)),
                    )
                  }
                  onChecklistSaved={(updated) =>
                    setTasks((list) => list.map((t) => (t.id === updated.id ? updated : t)))
                  }
                  onNotesChanged={() => {
                    onHistoryShouldRefresh?.();
                    void refresh();
                  }}
                  onTransition={(status, notes, dueDate, followUp) =>
                    onTransition(task.id, status, notes, dueDate, followUp)
                  }
                  onAssign={(assigneeId) => onAssign(task.id, assigneeId)}
                  onRemove={() => onRemove(task.id)}
                />
              ))}
            </ul>
          )}

          {suggestions.length > 0 && (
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
                    {tpl.description && <p className="task-description">{tpl.description}</p>}
                    {tpl.checklist.length > 0 && (
                      <span className="task-meta">
                        {tpl.checklist.length} {tpl.checklist.length === 1 ? 'action' : 'actions'} à
                        cocher
                      </span>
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

          {canManageTeam(assetTeamId) && (
            <AdHocTaskForm onCreate={onCreateAdHoc} assetTeamId={assetTeamId} />
          )}
        </>
      )}
    </section>
  );
}

function TaskRow({
  task,
  teamName,
  canManage,
  canAct,
  currentUserId,
  templateChecklist,
  onChecklistItemChanged,
  onChecklistSaved,
  onNotesChanged,
  onTransition,
  onAssign,
  onRemove,
}: {
  task: AssetTask;
  teamName: string | null;
  canManage: boolean;
  /** May transition this specific task. */
  canAct: boolean;
  currentUserId: string | null;
  /** Checklist of the template this task came from; empty for ad-hoc tasks. */
  templateChecklist: string[];
  onChecklistItemChanged: (item: TaskChecklistItem) => void;
  onChecklistSaved: (task: AssetTask) => void;
  onNotesChanged: () => void;
  onTransition: (
    status: AssetTaskStatus,
    notes: string | null,
    dueDate: string | null | undefined,
    followUp: boolean,
  ) => Promise<void>;
  onAssign: (assigneeId: string | null) => Promise<void>;
  onRemove: () => Promise<void> | void;
}) {
  const [notes, setNotes] = useState('');
  const [nextDue, setNextDue] = useState('');
  const [followUp, setFollowUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const recurring = task.recurrenceInterval !== null && task.recurrenceUnit !== null;
  const noteCount = task._count?.notes ?? 0;
  const [editingChecklist, setEditingChecklist] = useState(false);
  const blocker = checklistBlocker(task.checklist);

  const doTransition = async (status: AssetTaskStatus) => {
    setBusy(true);
    try {
      // An explicit date only matters when (re)planning or re-arming a recurring task.
      const sendDate = status === 'SCHEDULED' || (status === 'DONE' && recurring);
      await onTransition(
        status,
        notes.trim() || null,
        sendDate && nextDue ? nextDue : undefined,
        status === 'DONE' && followUp,
      );
      setNotes('');
      setFollowUp(false);
      setNextDue('');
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
          <div className="task-meta task-meta--due">
            <DueBadge dueDate={task.dueDate} status={task.status} />
            {task.lastDoneAt && <span>Dernière exécution : {formatDateTime(task.lastDoneAt)}</span>}
          </div>
        </div>
        <Badge tone={statusTone(task.status)}>{ASSET_TASK_STATUS_LABEL[task.status]}</Badge>
      </div>
      {task.description && <p className="task-description">{task.description}</p>}

      <div className="task-assignee">
        <span className="task-assignee__label">Assigné à</span>
        <TaskAssigneeControl task={task} busy={busy} onAssign={(id) => void onAssign(id)} />
      </div>

      {editingChecklist ? (
        <TaskChecklistEditor
          task={task}
          templateChecklist={templateChecklist}
          onSaved={onChecklistSaved}
          onClose={() => setEditingChecklist(false)}
        />
      ) : (
        <>
          <TaskChecklist task={task} canAct={canAct} onItemChanged={onChecklistItemChanged} />
          {canManage && task.status !== 'DONE' && (
            <button
              type="button"
              className="btn btn--ghost btn--sm task-history-toggle"
              onClick={() => setEditingChecklist(true)}
            >
              {task.checklist.length > 0
                ? 'Modifier les actions'
                : '+ Ajouter des actions à cocher'}
            </button>
          )}
        </>
      )}

      {canAct && (
        <>
          <div className="task-card__inputs">
            <textarea
              className="textarea textarea--inline"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes (optionnel) — jointes à la prochaine action"
            />
            <Field
              label={recurring ? 'Prochaine échéance' : 'Échéance'}
              hint={
                recurring
                  ? 'Vide = calculée automatiquement à partir d’aujourd’hui'
                  : 'Appliquée avec « Planifier »'
              }
            >
              <DateInput
                className="input"
                value={nextDue}
                onChange={(e) => setNextDue(e.target.value)}
              />
            </Field>
          </div>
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
                disabled={busy || task.status === 'DONE' || blocker !== null}
                onClick={() => void doTransition('DONE')}
                title={
                  blocker ??
                  (recurring
                    ? 'Enregistre l’exécution et replanifie la prochaine occurrence'
                    : undefined)
                }
              >
                {recurring ? 'Effectuée (replanifier)' : 'Marquer effectuée'}
              </button>
              <button
                type="button"
                className="btn btn--danger btn--sm"
                disabled={busy || task.status === 'CANCELLED'}
                onClick={() => void doTransition('CANCELLED')}
              >
                Annuler
              </button>
              {task.status !== 'DONE' && (
                <FollowUpCheckbox task={task} checked={followUp} onChange={setFollowUp} />
              )}
            </div>
            {canManage && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={busy}
                onClick={() => void onRemove()}
              >
                Retirer
              </button>
            )}
          </div>
        </>
      )}

      <div className="task-card__toggles">
        <button
          type="button"
          className="btn btn--ghost btn--sm task-history-toggle"
          onClick={() => setNotesOpen((v) => !v)}
        >
          {notesOpen ? '▾ ' : '▸ '}Notes d’exécution{noteCount > 0 ? ` (${noteCount})` : ''}
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm task-history-toggle"
          onClick={() => setHistoryOpen((v) => !v)}
        >
          {historyOpen ? '▾ Masquer l’historique' : '▸ Voir l’historique'}
        </button>
      </div>
      {notesOpen && (
        <TaskNotesPanel
          taskId={task.id}
          canAct={canAct}
          canManage={canManage}
          currentUserId={currentUserId}
          onChanged={onNotesChanged}
        />
      )}
      {historyOpen && <TaskHistory taskId={task.id} />}
    </li>
  );
}

const EMPTY_DEFS = new Map<string, AssetTypeFieldDef>();
const EMPTY_TYPES = new Map<string, AssetType>();
const EMPTY_TEAMS = new Map<string, Team>();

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
            <span className={`timeline__action timeline__action--${ev.action.toLowerCase()}`}>
              {ASSET_HISTORY_ACTION_LABEL[ev.action]}
            </span>
            <span className="timeline__meta">
              par {ev.actor?.displayName ?? ev.actor?.email ?? 'Système'} ·{' '}
              {formatDateTime(ev.createdAt)}
            </span>
          </div>
          {ev.changes && Object.keys(ev.changes).length > 0 && (
            <ul className="timeline__diff">
              {Object.entries(ev.changes).map(([field, { from, to }]) => (
                <li key={field}>
                  <span className="timeline__field">{fieldLabel(field, EMPTY_DEFS)}</span>
                  {' : '}
                  <span className="timeline__from">
                    {formatAssetValue(
                      field,
                      from,
                      EMPTY_DEFS,
                      EMPTY_TYPES,
                      EMPTY_TYPES,
                      EMPTY_TEAMS,
                    )}
                  </span>
                  {' → '}
                  <span className="timeline__to">
                    {formatAssetValue(field, to, EMPTY_DEFS, EMPTY_TYPES, EMPTY_TYPES, EMPTY_TEAMS)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {ev.notes && <div className="timeline__notes">« {ev.notes} »</div>}
        </li>
      ))}
    </ul>
  );
}

function AdHocTaskForm({
  onCreate,
  assetTeamId,
}: {
  onCreate: (payload: {
    name: string;
    teamId?: string | null;
    recurrenceInterval?: number | null;
    recurrenceUnit?: RecurrenceUnit | null;
    description?: string;
    checklist?: string[];
    dueDate?: string | null;
    assigneeId?: string | null;
  }) => Promise<void>;
  assetTeamId: string | null;
}) {
  const { options, byId: teamById } = useTeams();
  const { canManageTeam } = useTaskAccess();
  const teamOptions = options.filter((o) => canManageTeam(o.value));
  const { options: assigneeOptions } = useAssignees();
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [teamId, setTeamId] = useState<string>('');
  const [interval, setInterval] = useState<string>('');
  const [unit, setUnit] = useState<RecurrenceUnit | ''>('');
  const [description, setDescription] = useState('');
  const [checklist, setChecklist] = useState('');
  const [dueDate, setDueDate] = useState('');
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
        checklist: parseChecklist(checklist),
        // Empty + recurring → let the API default to today + one period.
        dueDate: dueDate || (intervalNum && unit ? undefined : null),
        assigneeId: assigneeId || null,
      });
      setAssigneeId('');
      setName('');
      setTeamId('');
      setInterval('');
      setUnit('');
      setDescription('');
      setChecklist('');
      setDueDate('');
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
            placeholder={
              assetTeamId
                ? `${teamById.get(assetTeamId)?.name ?? '…'} (équipe de l’actif)`
                : 'Choisir une équipe…'
            }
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
      <div className="field-row--3 field-row">
        <Field label="Assigné à">
          <Combobox<string>
            value={assigneeId}
            onChange={(v) => setAssigneeId(v)}
            options={assigneeOptions}
            placeholder="Non assignée"
            emptyText="Aucun utilisateur"
          />
        </Field>
        <Field
          label={interval && unit ? 'Première échéance' : 'Échéance'}
          hint={
            interval && unit
              ? 'Vide = aujourd’hui + une période'
              : 'Optionnel pour une tâche ponctuelle'
          }
        >
          <DateInput
            className="input"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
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
      <Field label="Actions à cocher" hint="Une action par ligne (optionnel).">
        <ChecklistTextarea value={checklist} onChange={setChecklist} />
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

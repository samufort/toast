import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { assignAssetTask, listAllTasks, transitionAssetTask } from '../lib/api';
import {
  ASSET_TASK_STATUS_LABEL,
  assigneeLabel,
  dueState,
  formatDate,
  formatDateTime,
  formatRecurrence,
  typeOptions,
} from '../lib/labels';
import type {
  AssetTaskStatus,
  TaskChecklistItem,
  TaskListFilters,
  TaskListItem,
  TaskListResult,
} from '../lib/types';
import { ASSET_TASK_STATUSES } from '../lib/types';
import { Combobox } from '../components/Combobox';
import { DueBadge } from '../components/DueBadge';
import { TaskChecklist } from '../components/TaskChecklist';
import { TaskNotesPanel } from '../components/TaskNotesPanel';
import { useAuth } from '../auth/AuthProvider';
import { checklistBlocker, checklistProgress, withChecklistItem } from '../lib/checklist';
import { useAssetTypes } from '../lib/asset-types-context';
import { useAssignees } from '../lib/assignees-context';
import { useTeams } from '../lib/teams-context';
import { useToast } from '../lib/toast-context';
import { useDebouncedValue, usePageTitle } from '../lib/hooks';

const PAGE_SIZE = 50;
/** Max allowed by the API; a month grid holds 42 days so this is plenty. */
const CALENDAR_PAGE_SIZE = 200;

type View = 'calendar' | 'table';
type DuePreset = 'all' | 'overdue' | 'week' | 'month';

const STATUS_OPTIONS = ASSET_TASK_STATUSES.map((s) => ({
  value: s,
  label: ASSET_TASK_STATUS_LABEL[s],
}));

// ---------- date helpers (local calendar, ISO yyyy-mm-dd keys) ----------

function isoLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return isoLocal(d);
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

/** Monday-first 6-week grid covering the month. */
function monthGrid(month: Date): Date[] {
  const first = startOfMonth(month);
  const offset = (first.getDay() + 6) % 7; // 0 = Monday
  const start = new Date(first);
  start.setDate(first.getDate() - offset);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

function monthTitle(d: Date): string {
  const s = d.toLocaleDateString('fr-CA', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function presetToFilters(preset: DuePreset): Pick<TaskListFilters, 'overdue' | 'dueBefore'> {
  switch (preset) {
    case 'overdue':
      return { overdue: true, dueBefore: undefined };
    case 'week':
      return { overdue: undefined, dueBefore: isoDaysFromNow(7) };
    case 'month':
      return { overdue: undefined, dueBefore: isoDaysFromNow(30) };
    default:
      return { overdue: undefined, dueBefore: undefined };
  }
}

/** Visual tone of a task chip in the calendar. */
function chipTone(t: TaskListItem): 'overdue' | 'today' | 'soon' | 'later' | 'done' | 'cancelled' {
  if (t.status === 'DONE') return 'done';
  if (t.status === 'CANCELLED') return 'cancelled';
  const s = dueState(t.dueDate, t.status);
  return s === 'none' ? 'later' : s;
}

// ---------- page ----------

export function TasksPage() {
  const { user, hasPermission } = useAuth();
  const canReadAll = hasPermission('TASK_READ_ALL');
  const canAssign = hasPermission('TASK_ASSIGN');
  const canManageTasks = hasPermission('TASK_MANAGE');
  const canReadAssets = hasPermission('PHYSICAL_ASSET_READ');
  const { types, byId: typeById } = useAssetTypes();
  const { teams, byId: teamById } = useTeams();
  const { options: assigneeOptions } = useAssignees();

  const toast = useToast();
  usePageTitle('Tâches');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput);
  const [view, setView] = useState<View>('calendar');
  const [preset, setPreset] = useState<DuePreset>('all');
  const [month, setMonth] = useState<Date>(() => startOfMonth(new Date()));
  const [filters, setFilters] = useState<TaskListFilters>({
    status: 'SCHEDULED',
    mine: !canReadAll,
    page: 1,
    pageSize: PAGE_SIZE,
  });
  const [data, setData] = useState<TaskListResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const typeOpts = useMemo(() => typeOptions(types), [types]);
  const teamOpts = useMemo(
    () => teams.map((t) => ({ value: t.id, label: t.name })),
    [teams],
  );

  // Calendar fetches the visible 6-week range; table fetches the paged preset.
  const grid = useMemo(() => monthGrid(month), [month]);
  const effectiveFilters = useMemo<TaskListFilters>(() => {
    if (view === 'calendar') {
      return {
        ...filters,
        overdue: undefined,
        dueAfter: isoLocal(grid[0]),
        dueBefore: isoLocal(grid[grid.length - 1]),
        page: 1,
        pageSize: CALENDAR_PAGE_SIZE,
      };
    }
    return { ...filters, dueAfter: undefined, pageSize: PAGE_SIZE };
  }, [view, filters, grid]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await listAllTasks(effectiveFilters));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [effectiveFilters]);

  useEffect(() => {
    void refresh();
  }, [refresh, tick]);

  useEffect(() => {
    setFilters((f) =>
      (f.search ?? '') === debouncedSearch ? f : { ...f, search: debouncedSearch || undefined, page: 1 },
    );
  }, [debouncedSearch]);

  // Overdue count (scheduled, before today) is shown as a banner on both views.
  const [overdueCount, setOverdueCount] = useState<number | null>(null);
  useEffect(() => {
    listAllTasks({
      status: 'SCHEDULED',
      overdue: true,
      mine: filters.mine,
      teamId: filters.teamId,
      typeId: filters.typeId,
      assigneeId: filters.assigneeId,
      page: 1,
      pageSize: 1,
    })
      .then((r) => setOverdueCount(r.total))
      .catch(() => setOverdueCount(null));
  }, [filters.mine, filters.teamId, filters.typeId, filters.assigneeId, tick]);

  const update = (patch: Partial<TaskListFilters>) =>
    setFilters((f) => ({ ...f, ...patch, page: 1 }));

  const onPreset = (p: DuePreset) => {
    setPreset(p);
    update({ ...presetToFilters(p), ...(p === 'overdue' ? { status: 'SCHEDULED' } : {}) });
  };

  const canAct = (t: TaskListItem) =>
    canAssign || (!!user && t.assigneeId === user.id);

  const onDone = async (task: TaskListItem) => {
    setBusyId(task.id);
    setError(null);
    try {
      await transitionAssetTask(task.id, { status: 'DONE', notes: null });
      toast.success(
        task.recurrenceInterval
          ? `« ${task.name} » effectuée et replanifiée.`
          : `« ${task.name} » marquée effectuée.`,
      );
      setTick((n) => n + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const onAssign = async (task: TaskListItem, assigneeId: string | null) => {
    setBusyId(task.id);
    setError(null);
    try {
      await assignAssetTask(task.id, assigneeId);
      toast.success(assigneeId ? 'Tâche assignée.' : 'Assignation retirée.');
      setTick((n) => n + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  // Merged in place: a refetch per tick would be slow and reorder answers.
  const onChecklistItemChanged = (taskId: string, item: TaskChecklistItem) =>
    setData((d) =>
      d && {
        ...d,
        items: d.items.map((t) => (t.id === taskId ? withChecklistItem(t, item) : t)),
      },
    );

  const total = data?.total ?? 0;

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>Tâches</h1>
          <p>
            {filters.mine ? 'Mes tâches' : 'Entretien planifié sur les actifs'}
            {view === 'table' && ` — ${total} ${total === 1 ? 'tâche' : 'tâches'}`}
          </p>
        </div>
        <div className="page-header__actions">
          <div className="tabs tabs--inline" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={view === 'calendar'}
              className={`tabs__tab ${view === 'calendar' ? 'is-active' : ''}`}
              onClick={() => setView('calendar')}
            >
              Calendrier
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'table'}
              className={`tabs__tab ${view === 'table' ? 'is-active' : ''}`}
              onClick={() => setView('table')}
            >
              Tableau
            </button>
          </div>
        </div>
      </div>

      {error && <div className="banner banner--error">{error}</div>}

      {overdueCount !== null && overdueCount > 0 && (
        <div className="banner banner--warning">
          {overdueCount === 1
            ? '1 tâche planifiée est en retard.'
            : `${overdueCount} tâches planifiées sont en retard.`}
          {view === 'calendar' && (
            <>
              {' '}
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  setView('table');
                  onPreset('overdue');
                }}
              >
                Voir dans le tableau
              </button>
            </>
          )}
        </div>
      )}

      <div className="card">
        <div className="filters filters--tasks">
          <input
            className="input"
            placeholder="Rechercher par nom de tâche ou identifiant d’actif…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Rechercher une tâche"
          />
          {view === 'table' ? (
            <select
              className="select"
              value={preset}
              onChange={(e) => onPreset(e.target.value as DuePreset)}
            >
              <option value="all">Toutes les échéances</option>
              <option value="overdue">En retard</option>
              <option value="week">7 prochains jours</option>
              <option value="month">30 prochains jours</option>
            </select>
          ) : (
            <Combobox<AssetTaskStatus>
              value={filters.status ?? ''}
              onChange={(v) =>
                update({ status: (v || undefined) as AssetTaskStatus | undefined })
              }
              options={STATUS_OPTIONS}
              placeholder="Planifiées (défaut)"
            />
          )}
          {view === 'table' && (
            <Combobox<AssetTaskStatus>
              value={filters.status ?? ''}
              onChange={(v) => {
                if (preset === 'overdue' && v !== 'SCHEDULED') setPreset('all');
                update({
                  status: (v || undefined) as AssetTaskStatus | undefined,
                  ...(preset === 'overdue' && v !== 'SCHEDULED' ? { overdue: undefined } : {}),
                });
              }}
              options={STATUS_OPTIONS}
              placeholder="Planifiées (défaut)"
            />
          )}
          <Combobox<string>
            value={filters.teamId ?? ''}
            onChange={(v) => update({ teamId: v || undefined })}
            options={teamOpts}
            placeholder="Toutes les équipes"
          />
          {canReadAssets && (
            <Combobox<string>
              value={filters.typeId ?? ''}
              onChange={(v) => update({ typeId: v || undefined })}
              options={typeOpts}
              placeholder="Tous les types d’actif"
            />
          )}
          {canAssign && !filters.mine && (
            <Combobox<string>
              value={filters.assigneeId ?? ''}
              onChange={(v) => update({ assigneeId: v || undefined })}
              options={assigneeOptions}
              placeholder="Tous les assignés"
            />
          )}
          {canReadAll && (
            <label className="checkbox filters__checkbox">
              <input
                type="checkbox"
                checked={!!filters.mine}
                onChange={(e) =>
                  update({ mine: e.target.checked || undefined, assigneeId: undefined })
                }
              />
              Mes tâches seulement
            </label>
          )}
        </div>

        {view === 'calendar' ? (
          <CalendarView
            month={month}
            grid={grid}
            items={data?.items ?? []}
            loading={loading && !data}
            onPrev={() => setMonth((m) => addMonths(m, -1))}
            onNext={() => setMonth((m) => addMonths(m, 1))}
            onToday={() => setMonth(startOfMonth(new Date()))}
            renderTask={(t) => (
              <TaskDetails
                task={t}
                typeLabel={typeById.get(t.asset.typeId)?.label ?? null}
                teamName={t.teamId ? teamById.get(t.teamId)?.name ?? null : null}
                canAct={canAct(t)}
                canAssign={canAssign}
                canManage={canManageTasks}
                canReadAssets={canReadAssets}
                currentUserId={user?.id ?? null}
                busy={busyId === t.id}
                assigneeOptions={assigneeOptions}
                onDone={() => onDone(t)}
                onAssign={(id) => onAssign(t, id)}
                onChecklistItemChanged={(item) => onChecklistItemChanged(t.id, item)}
                onNotesChanged={() => setTick((n) => n + 1)}
              />
            )}
          />
        ) : (
          <TableView
            data={data}
            loading={loading && !data}
            filters={filters}
            setPage={(page) => setFilters((f) => ({ ...f, page }))}
            typeLabel={(id) => typeById.get(id)?.label ?? '—'}
            teamName={(id) => (id ? teamById.get(id)?.name ?? '—' : '—')}
            canAct={canAct}
            canAssign={canAssign}
            canReadAssets={canReadAssets}
            busyId={busyId}
            assigneeOptions={assigneeOptions}
            onDone={onDone}
            onAssign={onAssign}
            onChecklistItemChanged={onChecklistItemChanged}
          />
        )}
      </div>
    </>
  );
}

// ---------- calendar ----------

function CalendarView({
  month,
  grid,
  items,
  loading,
  onPrev,
  onNext,
  onToday,
  renderTask,
}: {
  month: Date;
  grid: Date[];
  items: TaskListItem[];
  loading: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  renderTask: (t: TaskListItem) => React.ReactNode;
}) {
  const todayKey = isoLocal(new Date());
  const [selected, setSelected] = useState<string>(todayKey);

  // Reset selection to the 1st (or today) when the month changes.
  useEffect(() => {
    const firstKey = isoLocal(startOfMonth(month));
    setSelected(todayKey.slice(0, 7) === firstKey.slice(0, 7) ? todayKey : firstKey);
  }, [month, todayKey]);

  const byDay = useMemo(() => {
    const map = new Map<string, TaskListItem[]>();
    for (const t of items) {
      if (!t.dueDate) continue;
      const key = t.dueDate.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(t);
      map.set(key, list);
    }
    return map;
  }, [items]);

  const selectedTasks = byDay.get(selected) ?? [];
  const currentMonth = month.getMonth();

  return (
    <div className="calendar">
      <div className="calendar__toolbar">
        <div className="calendar__nav">
          <button type="button" className="btn btn--ghost btn--sm" onClick={onPrev} aria-label="Mois précédent">
            ◀
          </button>
          <button type="button" className="btn btn--secondary btn--sm" onClick={onToday}>
            Aujourd’hui
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onNext} aria-label="Mois suivant">
            ▶
          </button>
        </div>
        <h2 className="calendar__title">{monthTitle(month)}</h2>
        <div className="calendar__legend">
          <span className="cal-chip cal-chip--overdue">En retard</span>
          <span className="cal-chip cal-chip--today">Aujourd’hui</span>
          <span className="cal-chip cal-chip--soon">7 jours</span>
          <span className="cal-chip cal-chip--later">À venir</span>
          <span className="cal-chip cal-chip--done">Effectuée</span>
        </div>
      </div>

      {loading ? (
        <div className="empty">
          <span className="spinner" />
        </div>
      ) : (
        <div className="calendar__grid" role="grid">
          {WEEKDAYS.map((d) => (
            <div key={d} className="calendar__weekday">
              {d}
            </div>
          ))}
          {grid.map((day) => {
            const key = isoLocal(day);
            const tasks = byDay.get(key) ?? [];
            const isToday = key === todayKey;
            const outside = day.getMonth() !== currentMonth;
            const extra = tasks.length - 3;
            return (
              <button
                type="button"
                key={key}
                role="gridcell"
                aria-selected={selected === key}
                className={[
                  'calendar__day',
                  outside ? 'is-outside' : '',
                  isToday ? 'is-today' : '',
                  selected === key ? 'is-selected' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setSelected(key)}
              >
                <span className="calendar__date">{day.getDate()}</span>
                <span className="calendar__chips">
                  {tasks.slice(0, 3).map((t) => (
                    <span
                      key={t.id}
                      className={`cal-chip cal-chip--${chipTone(t)}`}
                      title={`${t.name} · ${t.asset.identifier}`}
                    >
                      {t.name}
                    </span>
                  ))}
                  {extra > 0 && <span className="cal-chip cal-chip--more">+{extra}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="calendar__day-panel">
        <div className="form-section__title">
          {formatDate(selected)} — {selectedTasks.length}{' '}
          {selectedTasks.length === 1 ? 'tâche' : 'tâches'}
        </div>
        {selectedTasks.length === 0 ? (
          <p className="muted">Aucune tâche à cette date.</p>
        ) : (
          <ul className="task-list">
            {selectedTasks.map((t) => (
              <li key={t.id} className="task-card">
                {renderTask(t)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Task card content shared by the calendar day panel. */
function TaskDetails({
  task,
  typeLabel,
  teamName,
  canAct,
  canAssign,
  canManage,
  canReadAssets,
  currentUserId,
  busy,
  assigneeOptions,
  onDone,
  onAssign,
  onChecklistItemChanged,
  onNotesChanged,
}: {
  task: TaskListItem;
  typeLabel: string | null;
  teamName: string | null;
  canAct: boolean;
  canAssign: boolean;
  canManage: boolean;
  canReadAssets: boolean;
  currentUserId: string | null;
  busy: boolean;
  assigneeOptions: { value: string; label: string }[];
  onDone: () => void;
  onAssign: (assigneeId: string | null) => void;
  onChecklistItemChanged: (item: TaskChecklistItem) => void;
  onNotesChanged: () => void;
}) {
  // Open the notes by default when the task has some: that's what a technician
  // on site comes here for.
  const noteCount = task._count?.notes ?? 0;
  const [notesOpen, setNotesOpen] = useState(noteCount > 0);
  const blocker = checklistBlocker(task.checklist);
  return (
    <>
      <div className="task-card__head">
        <div>
          <strong>{task.name}</strong>
          <div className="task-meta">
            {canReadAssets ? (
              <Link to={`/assets/${task.asset.id}/edit`}>{task.asset.identifier}</Link>
            ) : (
              <span>{task.asset.identifier}</span>
            )}
            {' · '}
            {[typeLabel, `${task.asset.brand} ${task.asset.model}`.trim(), teamName]
              .filter(Boolean)
              .join(' · ')}
          </div>
          <div className="task-meta task-meta--due">
            <DueBadge dueDate={task.dueDate} status={task.status} />
            <span>{formatRecurrence(task.recurrenceInterval, task.recurrenceUnit)}</span>
            {task.lastDoneAt && <span>Dernière exécution : {formatDateTime(task.lastDoneAt)}</span>}
          </div>
        </div>
        <span className="muted">{ASSET_TASK_STATUS_LABEL[task.status]}</span>
      </div>
      {task.description && <p className="task-description">{task.description}</p>}
      <TaskChecklist task={task} canAct={canAct} onItemChanged={onChecklistItemChanged} />
      <div className="task-card__actions">
        <div className="task-assignee">
          <span className="task-assignee__label">Assigné à</span>
          {canAssign ? (
            <Combobox<string>
              value={task.assigneeId ?? ''}
              onChange={(v) => onAssign(v || null)}
              options={assigneeOptions}
              placeholder="Non assignée"
              emptyText="Aucun utilisateur"
            />
          ) : (
            <span className={task.assignee ? '' : 'muted'}>{assigneeLabel(task.assignee)}</span>
          )}
        </div>
        {canAct && task.status === 'SCHEDULED' && (
          <button
            type="button"
            className="btn btn--success btn--sm"
            disabled={busy || blocker !== null}
            onClick={onDone}
            title={
              blocker ??
              (task.recurrenceInterval
                ? 'Enregistre l’exécution et replanifie la prochaine occurrence'
                : 'Marque la tâche comme effectuée')
            }
          >
            {task.recurrenceInterval ? 'Effectuée (replanifier)' : 'Marquer effectuée'}
          </button>
        )}
      </div>
      <button
        type="button"
        className="btn btn--ghost btn--sm task-history-toggle"
        onClick={() => setNotesOpen((v) => !v)}
      >
        {notesOpen ? '▾ ' : '▸ '}Notes d’exécution{noteCount > 0 ? ` (${noteCount})` : ''}
      </button>
      {notesOpen && (
        <TaskNotesPanel
          taskId={task.id}
          canAct={canAct}
          canManage={canManage}
          currentUserId={currentUserId}
          onChanged={onNotesChanged}
        />
      )}
    </>
  );
}

// ---------- table ----------

function TableView({
  data,
  loading,
  filters,
  setPage,
  typeLabel,
  teamName,
  canAct,
  canAssign,
  canReadAssets,
  busyId,
  assigneeOptions,
  onDone,
  onAssign,
  onChecklistItemChanged,
}: {
  data: TaskListResult | null;
  loading: boolean;
  filters: TaskListFilters;
  setPage: (page: number) => void;
  typeLabel: (typeId: string) => string;
  teamName: (teamId: string | null) => string;
  canAct: (t: TaskListItem) => boolean;
  canAssign: boolean;
  canReadAssets: boolean;
  busyId: string | null;
  assigneeOptions: { value: string; label: string }[];
  onDone: (t: TaskListItem) => void;
  onAssign: (t: TaskListItem, assigneeId: string | null) => void;
  onChecklistItemChanged: (taskId: string, item: TaskChecklistItem) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const total = data?.total ?? 0;
  const pageSize = filters.pageSize ?? PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = filters.page ?? 1;

  if (loading) {
    return (
      <div className="empty">
        <span className="spinner" />
      </div>
    );
  }
  if (!data || data.items.length === 0) {
    return (
      <div className="empty">
        <h3>Aucune tâche</h3>
        <p>Aucune tâche ne correspond à ces filtres.</p>
      </div>
    );
  }

  return (
    <>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Échéance</th>
              <th>Tâche</th>
              <th>Actif</th>
              <th>Équipe</th>
              <th>Assigné à</th>
              <th>Récurrence</th>
              <th>Dernière exécution</th>
              <th>Statut</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.items.map((t) => (
              <tr key={t.id}>
                <td>
                  <DueBadge dueDate={t.dueDate} status={t.status} />
                </td>
                <td>
                  <strong>{t.name}</strong>
                  {t.description && <div className="muted table__sub">{t.description}</div>}
                  {t.checklist.length > 0 && (
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm task-history-toggle"
                      aria-expanded={openId === t.id}
                      onClick={() => setOpenId((id) => (id === t.id ? null : t.id))}
                    >
                      {openId === t.id ? '▾ ' : '▸ '}Actions ({checklistProgress(t.checklist).done} /{' '}
                      {t.checklist.length})
                    </button>
                  )}
                  {openId === t.id && (
                    <TaskChecklist
                      task={t}
                      canAct={canAct(t)}
                      onItemChanged={(item) => onChecklistItemChanged(t.id, item)}
                    />
                  )}
                </td>
                <td>
                  {canReadAssets ? (
                    <Link to={`/assets/${t.asset.id}/edit`} className="table__id">
                      {t.asset.identifier}
                    </Link>
                  ) : (
                    <span className="table__id">{t.asset.identifier}</span>
                  )}
                  <div className="muted table__sub">
                    {typeLabel(t.asset.typeId)} · {t.asset.brand} {t.asset.model}
                  </div>
                </td>
                <td>{teamName(t.teamId)}</td>
                <td>
                  {canAssign ? (
                    <Combobox<string>
                      value={t.assigneeId ?? ''}
                      onChange={(v) => onAssign(t, v || null)}
                      options={assigneeOptions}
                      placeholder="Non assignée"
                      emptyText="Aucun utilisateur"
                    />
                  ) : (
                    <span className={t.assignee ? '' : 'muted'}>{assigneeLabel(t.assignee)}</span>
                  )}
                </td>
                <td>{formatRecurrence(t.recurrenceInterval, t.recurrenceUnit)}</td>
                <td>{t.lastDoneAt ? formatDateTime(t.lastDoneAt) : '—'}</td>
                <td>{ASSET_TASK_STATUS_LABEL[t.status]}</td>
                <td>
                  <div className="table__actions">
                    {canAct(t) && t.status === 'SCHEDULED' && (
                      <button
                        type="button"
                        className="btn btn--success btn--sm"
                        disabled={busyId === t.id || checklistBlocker(t.checklist) !== null}
                        onClick={() => onDone(t)}
                        title={
                          checklistBlocker(t.checklist) ??
                          (t.recurrenceInterval
                            ? 'Enregistre l’exécution et replanifie la prochaine occurrence'
                            : 'Marque la tâche comme effectuée')
                        }
                      >
                        Effectuée
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {total > pageSize && (
        <div className="pagination">
          <span>
            Page {currentPage} / {totalPages}
          </span>
          <div className="pagination__controls">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Précédent
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              Suivant
            </button>
          </div>
        </div>
      )}
    </>
  );
}

import { useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { checklistBlocker } from '../lib/checklist';
import { assigneeLabel } from '../lib/labels';
import { useAssignees } from '../lib/assignees-context';
import { taskTeamId, useTaskAccess } from '../lib/task-access';
import { useTeams } from '../lib/teams-context';
import type { AssetTask } from '../lib/types';
import { Combobox } from './Combobox';

/** Who the task is assigned to, with whatever this user may change about it. */
export function TaskAssigneeControl({
  task,
  busy,
  onAssign,
}: {
  task: AssetTask;
  busy?: boolean;
  onAssign: (assigneeId: string | null) => void;
}) {
  const { user } = useAuth();
  const access = useTaskAccess();
  const { options } = useAssignees();

  if (access.canAssign(task)) {
    return (
      <Combobox<string>
        value={task.assigneeId ?? ''}
        onChange={(v) => onAssign(v || null)}
        options={options}
        placeholder="Non assignée"
        emptyText="Aucun utilisateur"
      />
    );
  }
  return (
    <span className="task-assignee__self">
      <span className={task.assignee ? '' : 'muted'}>{assigneeLabel(task.assignee)}</span>
      {user && access.canTake(task) && (
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          disabled={busy}
          onClick={() => onAssign(user.id)}
        >
          M’assigner
        </button>
      )}
      {access.canRelease(task) && (
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={busy}
          onClick={() => onAssign(null)}
        >
          Me retirer
        </button>
      )}
    </span>
  );
}

/** « Suivi rapide ». Renders nothing when the task's team has no manager to notify. */
export function FollowUpCheckbox({
  task,
  checked,
  onChange,
  compact,
}: {
  task: AssetTask;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Label only; the recipient moves to the tooltip. */
  compact?: boolean;
}) {
  const { byId } = useTeams();
  const manager = byId.get(taskTeamId(task) ?? '')?.manager;
  if (!manager) return null;
  const recipient = `courriel à ${manager.displayName ?? manager.email}`;
  return (
    <label className="check" title={`Suivi rapide : ${recipient}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        Suivi rapide
        {!compact && <span className="muted"> ({recipient})</span>}
      </span>
    </label>
  );
}

/** « Effectuée » button and its follow-up checkbox, for the Tâches page. */
export function TaskDoneAction({
  task,
  busy,
  onDone,
  compact,
}: {
  task: AssetTask;
  busy: boolean;
  /** Resolves to false when the execution was not recorded. */
  onDone: (followUp: boolean) => Promise<boolean>;
  compact?: boolean;
}) {
  const [followUp, setFollowUp] = useState(false);
  const blocker = checklistBlocker(task.checklist);
  return (
    <div className="task-done">
      <FollowUpCheckbox task={task} checked={followUp} onChange={setFollowUp} compact={compact} />
      <button
        type="button"
        className="btn btn--success btn--sm"
        disabled={busy || blocker !== null}
        onClick={() =>
          // A recurring task stays on screen for its next occurrence: start it unticked.
          void onDone(followUp).then((ok) => {
            if (ok) setFollowUp(false);
          })
        }
        title={
          blocker ??
          (task.recurrenceInterval
            ? 'Enregistre l’exécution et replanifie la prochaine occurrence'
            : 'Marque la tâche comme effectuée')
        }
      >
        {compact
          ? 'Effectuée'
          : task.recurrenceInterval
            ? 'Effectuée (replanifier)'
            : 'Marquer effectuée'}
      </button>
    </div>
  );
}

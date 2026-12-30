import { useState } from 'react';

import type { AssetTask, TaskChecklistItem } from '@abritek/toast-shared';

import { toggleChecklistItem, updateAssetTask } from '@/shared/api/api';
import { assigneeLabel, formatDateTime } from '@/shared/labels';
import { Field } from '@/shared/ui/Field';
import { useToast } from '@/shared/ui/toast-context';

import { checklistProgress, checklistToText, parseChecklist } from './checklist';

type Props = {
  task: AssetTask;
  /** May tick (TASK_ASSIGN or assignee of this task). */
  canAct: boolean;
  /**
   * Called with the one item that changed. Quick successive ticks answer in any
   * order, so merge it into the latest state (see `withChecklistItem`).
   */
  onItemChanged: (item: TaskChecklistItem) => void;
};

/** The actions to tick off while executing a task. Renders nothing when there are none. */
export function TaskChecklist({ task, canAct, onItemChanged }: Props) {
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  if (task.checklist.length === 0) return null;
  const { done, total } = checklistProgress(task.checklist);
  const editable = canAct && task.status === 'SCHEDULED';

  const onToggle = async (item: TaskChecklistItem) => {
    setError(null);
    setPending((cur) => new Set(cur).add(item.id));
    try {
      onItemChanged(await toggleChecklistItem(task.id, item.id, !item.doneAt));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending((cur) => {
        const next = new Set(cur);
        next.delete(item.id);
        return next;
      });
    }
  };

  return (
    <div className="task-checklist">
      <div className="task-checklist__title">
        Actions à cocher
        <span className="task-meta">
          {done} / {total}
        </span>
      </div>
      {error && <div className="banner banner--error">{error}</div>}
      <ul className="task-checklist__items">
        {task.checklist.map((item) => {
          const busy = pending.has(item.id);
          return (
            <li key={item.id}>
              <label
                className={`task-checklist__item ${item.doneAt ? 'is-done' : ''} ${editable ? '' : 'is-readonly'}`}
              >
                <input
                  type="checkbox"
                  // Show the requested state while the request is in flight.
                  checked={busy ? !item.doneAt : !!item.doneAt}
                  disabled={busy || !editable}
                  onChange={() => void onToggle(item)}
                />
                <span>
                  <span className="task-checklist__label">{item.label}</span>
                  {item.doneAt && (
                    <span className="task-meta task-checklist__by">
                      {item.doneBy ? `${assigneeLabel(item.doneBy)} · ` : ''}
                      {formatDateTime(item.doneAt)}
                    </span>
                  )}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Textarea with one action per line, shared by the template and task forms. */
export function ChecklistTextarea({
  value,
  onChange,
  inline = false,
  ...fieldProps
}: {
  value: string;
  onChange: (text: string) => void;
  /** Compact variant for table cells. */
  inline?: boolean;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}) {
  return (
    <textarea
      {...fieldProps}
      className={`textarea textarea--checklist ${inline ? 'textarea--inline' : ''}`}
      rows={Math.min(12, Math.max(inline ? 2 : 3, value.split('\n').length))}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Une action par ligne"
    />
  );
}
ChecklistTextarea.acceptsFieldId = true;

/** Edits the list of one existing task (TASK_MANAGE). */
export function TaskChecklistEditor({
  task,
  templateChecklist,
  onSaved,
  onClose,
}: {
  task: AssetTask;
  /** Current list of the template the task came from, offered when the task has none. */
  templateChecklist: string[];
  onSaved: (task: AssetTask) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const [text, setText] = useState(() => checklistToText(task.checklist.map((i) => i.label)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSave = async () => {
    setBusy(true);
    setError(null);
    try {
      const updated = await updateAssetTask(task.id, { checklist: parseChecklist(text) });
      toast.success(`Liste d’actions de « ${task.name} » enregistrée.`);
      onSaved(updated);
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="task-checklist">
      {error && <div className="banner banner--error">{error}</div>}
      <Field
        label="Actions à cocher"
        hint="Une action par ligne. Une action dont le texte ne change pas reste cochée."
      >
        <ChecklistTextarea value={text} onChange={setText} />
      </Field>
      <div className="form-actions">
        <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={onClose}>
          Annuler
        </button>
        <div className="form-actions__right">
          {!text.trim() && templateChecklist.length > 0 && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={busy}
              onClick={() => setText(checklistToText(templateChecklist))}
            >
              Reprendre la liste du modèle
            </button>
          )}
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={busy}
            onClick={() => void onSave()}
          >
            {busy ? 'Enregistrement…' : 'Enregistrer la liste'}
          </button>
        </div>
      </div>
    </div>
  );
}

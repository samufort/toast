import type { Assignee } from './asset.contract.js';

export const ASSET_TASK_STATUSES = ['SCHEDULED', 'DONE', 'CANCELLED'] as const;
export type AssetTaskStatus = (typeof ASSET_TASK_STATUSES)[number];

export const RECURRENCE_UNITS = ['DAY', 'WEEK', 'MONTH', 'YEAR'] as const;
export type RecurrenceUnit = (typeof RECURRENCE_UNITS)[number];

/** One action to tick off while executing a task. `doneAt` null = not done yet. */
export type TaskChecklistItem = {
  id: string;
  label: string;
  doneAt: string | null;
  doneBy: Assignee | null;
};

export type AssetTask = {
  id: string;
  assetId: string;
  /** The asset's team applies when the task has none (see taskTeamId). */
  asset: { teamId: string | null };
  templateId: string | null;
  name: string;
  description: string | null;
  teamId: string | null;
  assigneeId: string | null;
  assignee: Assignee | null;
  recurrenceInterval: number | null;
  recurrenceUnit: RecurrenceUnit | null;
  /** ISO calendar date (YYYY-MM-DD) or null when the task has no deadline. */
  dueDate: string | null;
  /** ISO timestamp of the last DONE transition, or null. */
  lastDoneAt: string | null;
  status: AssetTaskStatus;
  active: boolean;
  /** In display order; ticks are cleared when a recurring task is re-armed. */
  checklist: TaskChecklistItem[];
  /** Present on every task read; number of execution notes. */
  _count?: { notes: number };
  createdAt: string;
  updatedAt: string;
};

export type TaskNoteAttachment = {
  id: string;
  noteId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
};

export type TaskNote = {
  id: string;
  taskId: string;
  authorId: string | null;
  author: Assignee | null;
  body: string | null;
  attachments: TaskNoteAttachment[];
  createdAt: string;
};

/** Row of the cross-asset task list — the task plus a slice of its asset. */
export type TaskListItem = AssetTask & {
  asset: {
    id: string;
    identifier: string;
    label: string | null;
    typeId: string;
    teamId: string | null;
    brand: string;
    model: string;
  };
};

export type TaskListFilters = {
  status?: AssetTaskStatus;
  teamId?: string;
  typeId?: string;
  assigneeId?: string;
  mine?: boolean;
  overdue?: boolean;
  dueAfter?: string;
  dueBefore?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

export type TaskListResult = {
  items: TaskListItem[];
  total: number;
  page: number;
  pageSize: number;
};

export type AssetTaskPayload = {
  templateId?: string;
  name?: string;
  description?: string | null;
  teamId?: string | null;
  assigneeId?: string | null;
  recurrenceInterval?: number | null;
  recurrenceUnit?: RecurrenceUnit | null;
  checklist?: string[];
  dueDate?: string | null;
};

export type AssetTaskUpdatePayload = {
  name?: string;
  description?: string | null;
  teamId?: string | null;
  recurrenceInterval?: number | null;
  recurrenceUnit?: RecurrenceUnit | null;
  checklist?: string[];
  dueDate?: string | null;
};

export type AssetTaskTransitionPayload = {
  status: AssetTaskStatus;
  notes?: string | null;
  dueDate?: string | null;
  /** « Suivi rapide »: e-mail the team's manager. DONE only. */
  followUp?: boolean;
};

/** Outcome of the « Suivi rapide » e-mail; the execution is recorded either way. */
export type FollowUpResult = 'SENT' | 'FAILED' | 'NOT_CONFIGURED';

export type AssetTaskAssignPayload = { assigneeId: string | null };

/** Text part of the multipart body; the files travel next to it as `files[]`. */
export type TaskNotePayload = { body?: string };

export type ChecklistItemTogglePayload = { done: boolean };

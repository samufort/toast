import type { AuthUser, Permission } from '../auth/permissions';
import type {
  Assignee,
  AssetAttachment,
  AssetHistoryEvent,
  AssetPayload,
  AssetTask,
  AssetTaskHistoryEvent,
  AssetTaskPayload,
  AssetTaskTransitionPayload,
  AssetTaskUpdatePayload,
  AssetType,
  AssetTypeFieldDef,
  AssetTypePayload,
  AssetTypeTaskTemplate,
  AssetTypeUpdatePayload,
  FieldDefPayload,
  FieldDefUpdatePayload,
  ListFilters,
  ListResult,
  PhysicalAsset,
  TaskTemplatePayload,
  TaskTemplateUpdatePayload,
  TaskListFilters,
  TaskListResult,
  TaskChecklistItem,
  TaskNote,
  Dashboard,
  DeviceSoftware,
  SoftwareAsset,
  SoftwareHistoryEvent,
  SoftwareInstallation,
  InstallationPayload,
  InstallationUpdatePayload,
  SoftwareListFilters,
  SoftwareListResult,
  SoftwarePayload,
  FollowUpResult,
  Team,
  TeamPayload,
  TeamUpdatePayload,
} from './types';

export type HealthResponse = {
  status: 'ok' | 'degraded';
  db: 'connected' | 'disconnected';
  uptime: number;
  timestamp: string;
};

export type ManagedUser = {
  id: string;
  email: string;
  azureOid: string | null;
  displayName: string | null;
  isAdmin: boolean;
  permissions: Permission[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
};

export type CreateUserPayload = {
  email: string;
  displayName?: string;
  isAdmin?: boolean;
  permissions?: Permission[];
};

export type UpdateUserPayload = {
  displayName?: string;
  isAdmin?: boolean;
  permissions?: Permission[];
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let accessTokenGetter: (() => Promise<string | null>) | null = null;
export function setAccessTokenGetter(fn: () => Promise<string | null>) {
  accessTokenGetter = fn;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) ?? {}),
  };
  if (accessTokenGetter) {
    const token = await accessTokenGetter();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`/api${path}`, { ...init, headers });
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = (await res.json()) as { message?: string | string[] };
      if (body.message) {
        message = Array.isArray(body.message) ? body.message.join(', ') : body.message;
      }
    } catch {
      /* body wasn't JSON */
    }
    throw new ApiError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/** Authenticated GET that resolves to a Blob (CSV exports, attachment downloads). */
async function requestBlob(path: string): Promise<{ blob: Blob; filename: string | null }> {
  const headers: Record<string, string> = {};
  if (accessTokenGetter) {
    const token = await accessTokenGetter();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`/api${path}`, { headers });
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = (await res.json()) as { message?: string | string[] };
      if (body.message) {
        message = Array.isArray(body.message) ? body.message.join(', ') : body.message;
      }
    } catch {
      /* not JSON */
    }
    throw new ApiError(message, res.status);
  }
  const cd = res.headers.get('Content-Disposition') ?? '';
  const star = /filename\*=UTF-8''([^;]+)/i.exec(cd);
  const plain = /filename="?([^";]+)"?/i.exec(cd);
  const filename = star ? decodeURIComponent(star[1]) : plain ? plain[1] : null;
  return { blob: await res.blob(), filename };
}

/** Trigger a browser download of an authenticated resource. */
export async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const { blob, filename } = await requestBlob(path);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename ?? fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Resolve an authenticated resource to an object URL for <img>/<audio>/<video>.
 * Caller must revoke it when done (see useObjectUrl in AuthMedia).
 */
export async function fetchObjectUrl(path: string): Promise<string> {
  const { blob } = await requestBlob(path);
  return URL.createObjectURL(blob);
}

/** Shared multipart POST (attachments, task notes). Lets the browser set the boundary. */
async function postMultipart<T>(path: string, form: FormData): Promise<T> {
  const headers: Record<string, string> = {};
  if (accessTokenGetter) {
    const token = await accessTokenGetter();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`/api${path}`, { method: 'POST', headers, body: form });
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = (await res.json()) as { message?: string | string[] };
      if (body.message) {
        message = Array.isArray(body.message) ? body.message.join(', ') : body.message;
      }
    } catch {
      /* not JSON */
    }
    throw new ApiError(message, res.status);
  }
  return res.json() as Promise<T>;
}

/** Open an authenticated resource in a new tab (PDF / image preview). */
export async function openFile(path: string): Promise<void> {
  const { blob } = await requestBlob(path);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>('/health');
}

export function getMe(): Promise<AuthUser> {
  return request<AuthUser>('/auth/me');
}

export function listAssets(filters: ListFilters): Promise<ListResult> {
  const qs = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== null) qs.set(k, String(v));
  });
  const q = qs.toString();
  return request<ListResult>(`/assets${q ? `?${q}` : ''}`);
}

export function exportAssetsCsv(filters: ListFilters): Promise<void> {
  const qs = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (k === 'page' || k === 'pageSize') return;
    if (v !== undefined && v !== '' && v !== null) qs.set(k, String(v));
  });
  const q = qs.toString();
  return downloadFile(`/assets/export.csv${q ? `?${q}` : ''}`, 'actifs.csv');
}

// Attachments — `basePath` is `/assets/:id/attachments` or `/software-assets/:id/attachments`.

export function attachmentsPath(kind: 'physical' | 'software', ownerId: string): string {
  return kind === 'physical' ? `/assets/${ownerId}/attachments` : `/software-assets/${ownerId}/attachments`;
}

export function listAttachments(basePath: string): Promise<AssetAttachment[]> {
  return request<AssetAttachment[]>(basePath);
}

export function uploadAttachment(basePath: string, file: File): Promise<AssetAttachment> {
  const form = new FormData();
  form.append('file', file, file.name);
  return postMultipart<AssetAttachment>(basePath, form);
}

export function deleteAttachment(basePath: string, attachmentId: string): Promise<{ id: string }> {
  return request<{ id: string }>(`${basePath}/${attachmentId}`, { method: 'DELETE' });
}

export function downloadAttachment(basePath: string, att: AssetAttachment): Promise<void> {
  return downloadFile(`${basePath}/${att.id}/download`, att.fileName);
}

export function openAttachment(basePath: string, att: AssetAttachment): Promise<void> {
  return openFile(`${basePath}/${att.id}/download?inline=1`);
}

// Software assets

function toQuery(filters: object, skip: string[] = []): string {
  const qs = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (skip.includes(k)) return;
    if (v !== undefined && v !== '' && v !== null) qs.set(k, String(v));
  });
  const q = qs.toString();
  return q ? `?${q}` : '';
}

export function listSoftware(filters: SoftwareListFilters): Promise<SoftwareListResult> {
  return request<SoftwareListResult>(`/software-assets${toQuery(filters)}`);
}

export function exportSoftwareCsv(filters: SoftwareListFilters): Promise<void> {
  return downloadFile(`/software-assets/export.csv${toQuery(filters, ['page', 'pageSize'])}`, 'logiciels.csv');
}

export function getSoftware(id: string): Promise<SoftwareAsset> {
  return request<SoftwareAsset>(`/software-assets/${id}`);
}

export function getSoftwareHistory(id: string): Promise<SoftwareHistoryEvent[]> {
  return request<SoftwareHistoryEvent[]>(`/software-assets/${id}/history`);
}

export function createSoftware(payload: SoftwarePayload): Promise<SoftwareAsset> {
  return request<SoftwareAsset>('/software-assets', { method: 'POST', body: JSON.stringify(payload) });
}

export function updateSoftware(id: string, payload: Partial<SoftwarePayload>): Promise<SoftwareAsset> {
  return request<SoftwareAsset>(`/software-assets/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export function deactivateSoftware(id: string): Promise<SoftwareAsset> {
  return request<SoftwareAsset>(`/software-assets/${id}`, { method: 'DELETE' });
}

export function reactivateSoftware(id: string): Promise<SoftwareAsset> {
  return request<SoftwareAsset>(`/software-assets/${id}/reactivate`, { method: 'POST' });
}

export function listInstallations(softwareId: string): Promise<SoftwareInstallation[]> {
  return request<SoftwareInstallation[]>(`/software-assets/${softwareId}/installations`);
}

export function renewSoftware(id: string): Promise<SoftwareAsset> {
  return request<SoftwareAsset>(`/software-assets/${id}/renew`, { method: 'POST' });
}

export function addInstallation(
  softwareId: string,
  payload: InstallationPayload,
): Promise<SoftwareInstallation> {
  return request<SoftwareInstallation>(`/software-assets/${softwareId}/installations`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateInstallation(
  softwareId: string,
  installationId: string,
  payload: InstallationUpdatePayload,
): Promise<SoftwareInstallation> {
  return request<SoftwareInstallation>(`/software-assets/${softwareId}/installations/${installationId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function removeInstallation(softwareId: string, installationId: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/software-assets/${softwareId}/installations/${installationId}`, {
    method: 'DELETE',
  });
}

export function listSoftwareForAsset(assetId: string): Promise<DeviceSoftware[]> {
  return request<DeviceSoftware[]>(`/assets/${assetId}/software`);
}

export function getAsset(id: string): Promise<PhysicalAsset> {
  return request<PhysicalAsset>(`/assets/${id}`);
}

export function getAssetHistory(id: string): Promise<AssetHistoryEvent[]> {
  return request<AssetHistoryEvent[]>(`/assets/${id}/history`);
}

export function createAsset(payload: AssetPayload): Promise<PhysicalAsset> {
  return request<PhysicalAsset>('/assets', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAsset(
  id: string,
  payload: Partial<AssetPayload>,
): Promise<PhysicalAsset> {
  return request<PhysicalAsset>(`/assets/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deactivateAsset(id: string): Promise<PhysicalAsset> {
  return request<PhysicalAsset>(`/assets/${id}`, { method: 'DELETE' });
}

export function reactivateAsset(id: string): Promise<PhysicalAsset> {
  return request<PhysicalAsset>(`/assets/${id}/reactivate`, { method: 'POST' });
}

export function listUsers(): Promise<ManagedUser[]> {
  return request<ManagedUser[]>('/users');
}

export function createUser(payload: CreateUserPayload): Promise<ManagedUser> {
  return request<ManagedUser>('/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateUser(
  id: string,
  payload: UpdateUserPayload,
): Promise<ManagedUser> {
  return request<ManagedUser>(`/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteUser(id: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/users/${id}`, { method: 'DELETE' });
}

// Asset types

export function listAssetTypes(): Promise<AssetType[]> {
  return request<AssetType[]>('/asset-types');
}

export function createAssetType(payload: AssetTypePayload): Promise<AssetType> {
  return request<AssetType>('/asset-types', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAssetType(
  id: string,
  payload: AssetTypeUpdatePayload,
): Promise<AssetType> {
  return request<AssetType>(`/asset-types/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteAssetType(id: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/asset-types/${id}`, { method: 'DELETE' });
}

// Asset-type field defs

export function listFieldDefs(assetTypeId: string): Promise<AssetTypeFieldDef[]> {
  return request<AssetTypeFieldDef[]>(`/asset-types/${assetTypeId}/fields`);
}

export function createFieldDef(payload: FieldDefPayload): Promise<AssetTypeFieldDef> {
  return request<AssetTypeFieldDef>('/asset-types/fields', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateFieldDef(
  id: string,
  payload: FieldDefUpdatePayload,
): Promise<AssetTypeFieldDef> {
  return request<AssetTypeFieldDef>(`/asset-types/fields/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteFieldDef(id: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/asset-types/fields/${id}`, { method: 'DELETE' });
}

// Task templates (on AssetType)

export function listTaskTemplates(assetTypeId: string): Promise<AssetTypeTaskTemplate[]> {
  return request<AssetTypeTaskTemplate[]>(`/asset-types/${assetTypeId}/task-templates`);
}

export function createTaskTemplate(
  assetTypeId: string,
  payload: TaskTemplatePayload,
): Promise<AssetTypeTaskTemplate> {
  return request<AssetTypeTaskTemplate>(`/asset-types/${assetTypeId}/task-templates`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTaskTemplate(
  id: string,
  payload: TaskTemplateUpdatePayload,
): Promise<AssetTypeTaskTemplate> {
  return request<AssetTypeTaskTemplate>(`/asset-types/task-templates/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteTaskTemplate(id: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/asset-types/task-templates/${id}`, {
    method: 'DELETE',
  });
}

// Asset tasks (per PhysicalAsset)

export function listAllTasks(filters: TaskListFilters): Promise<TaskListResult> {
  const qs = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== null) qs.set(k, String(v));
  });
  const q = qs.toString();
  return request<TaskListResult>(`/asset-tasks${q ? `?${q}` : ''}`);
}

export function listAssetTasks(assetId: string): Promise<AssetTask[]> {
  return request<AssetTask[]>(`/assets/${assetId}/tasks`);
}

export function createAssetTask(
  assetId: string,
  payload: AssetTaskPayload,
): Promise<AssetTask> {
  return request<AssetTask>(`/assets/${assetId}/tasks`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAssetTask(
  id: string,
  payload: AssetTaskUpdatePayload,
): Promise<AssetTask> {
  return request<AssetTask>(`/asset-tasks/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteAssetTask(id: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/asset-tasks/${id}`, { method: 'DELETE' });
}

export function transitionAssetTask(
  id: string,
  payload: AssetTaskTransitionPayload,
): Promise<AssetTask & { followUp?: FollowUpResult }> {
  return request<AssetTask & { followUp?: FollowUpResult }>(`/asset-tasks/${id}/transition`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function listAssignees(): Promise<Assignee[]> {
  return request<Assignee[]>('/asset-tasks/assignees');
}

export function assignAssetTask(id: string, assigneeId: string | null): Promise<AssetTask> {
  return request<AssetTask>(`/asset-tasks/${id}/assign`, {
    method: 'PATCH',
    body: JSON.stringify({ assigneeId }),
  });
}

export function toggleChecklistItem(
  taskId: string,
  itemId: string,
  done: boolean,
): Promise<TaskChecklistItem> {
  return request<TaskChecklistItem>(`/asset-tasks/${taskId}/checklist/${itemId}`, {
    method: 'PATCH',
    body: JSON.stringify({ done }),
  });
}

// Task execution notes

export function listTaskNotes(taskId: string): Promise<TaskNote[]> {
  return request<TaskNote[]>(`/asset-tasks/${taskId}/notes`);
}

export function createTaskNote(taskId: string, body: string, files: File[]): Promise<TaskNote> {
  const form = new FormData();
  if (body.trim()) form.append('body', body.trim());
  for (const f of files) form.append('files', f, f.name);
  return postMultipart<TaskNote>(`/asset-tasks/${taskId}/notes`, form);
}

export function deleteTaskNote(taskId: string, noteId: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/asset-tasks/${taskId}/notes/${noteId}`, { method: 'DELETE' });
}

export function taskNoteFilePath(taskId: string, noteId: string, fileId: string, inline = true): string {
  return `/asset-tasks/${taskId}/notes/${noteId}/files/${fileId}/download${inline ? '?inline=1' : ''}`;
}

export function getAssetTaskHistory(id: string): Promise<AssetTaskHistoryEvent[]> {
  return request<AssetTaskHistoryEvent[]>(`/asset-tasks/${id}/history`);
}

// Teams

export function listTeams(): Promise<Team[]> {
  return request<Team[]>('/teams');
}

export function createTeam(payload: TeamPayload): Promise<Team> {
  return request<Team>('/teams', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTeam(id: string, payload: TeamUpdatePayload): Promise<Team> {
  return request<Team>(`/teams/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteTeam(id: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/teams/${id}`, { method: 'DELETE' });
}

// Dashboard

export function getDashboard(months: number): Promise<Dashboard> {
  return request<Dashboard>(`/dashboard?months=${months}`);
}

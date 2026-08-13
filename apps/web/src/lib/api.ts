import type { AuthUser, Permission } from '../auth/permissions';
import type {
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
): Promise<AssetTask> {
  return request<AssetTask>(`/asset-tasks/${id}/transition`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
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

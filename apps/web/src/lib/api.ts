import type {
  AssetPayload,
  ListFilters,
  ListResult,
  PhysicalAsset,
} from './types';

export type HealthResponse = {
  status: 'ok' | 'degraded';
  db: 'connected' | 'disconnected';
  uptime: number;
  timestamp: string;
};

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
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
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>('/health');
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

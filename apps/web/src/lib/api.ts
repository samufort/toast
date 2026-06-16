export type HealthResponse = {
  status: 'ok' | 'degraded';
  db: 'connected' | 'disconnected';
  uptime: number;
  timestamp: string;
};

export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(`Health check failed: ${res.status}`);
  return res.json() as Promise<HealthResponse>;
}

export type HealthResponse = {
  status: 'ok' | 'degraded';
  db: 'connected' | 'disconnected';
  uptime: number;
  timestamp: string;
};

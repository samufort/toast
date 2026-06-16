import { useEffect, useState } from 'react';
import { getHealth, type HealthResponse } from './lib/api';

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getHealth()
      .then(setHealth)
      .catch((e: Error) => setError(e.message));
  }, []);

  return (
    <main>
      <h1>Toast</h1>
      <p>Internal IT asset management.</p>
      <section>
        <h2>API status</h2>
        {error && <p className="error">Error: {error}</p>}
        {health && (
          <ul>
            <li>Status: <strong>{health.status}</strong></li>
            <li>DB: <strong>{health.db}</strong></li>
            <li>Uptime: {health.uptime.toFixed(1)}s</li>
          </ul>
        )}
        {!health && !error && <p>Loading…</p>}
      </section>
    </main>
  );
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { Team } from '@abritek/toast-shared';

import { listTeams } from '@/shared/api/api';

type Status = 'idle' | 'loading' | 'loaded' | 'error';

type TeamsContextValue = {
  teams: Team[];
  byId: Map<string, Team>;
  status: Status;
  error: string | null;
  refresh: () => Promise<void>;
};

const TeamsContext = createContext<TeamsContextValue | null>(null);

export function useTeams(): TeamsContextValue {
  const ctx = useContext(TeamsContext);
  if (!ctx) throw new Error('useTeams must be used within TeamsProvider');
  return ctx;
}

export function TeamsProvider({ children }: { children: ReactNode }) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      setTeams(await listTeams());
      setStatus('loaded');
    } catch (e) {
      setError((e as Error).message);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<TeamsContextValue>(
    () => ({
      teams,
      byId: new Map(teams.map((t) => [t.id, t])),
      status,
      error,
      refresh,
    }),
    [teams, status, error, refresh],
  );

  return <TeamsContext.Provider value={value}>{children}</TeamsContext.Provider>;
}

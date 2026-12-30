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

import { useAuth } from '@/features/auth';
import { listTeams } from '@/shared/api/api';

type Status = 'idle' | 'loading' | 'loaded' | 'error';

type TeamsContextValue = {
  teams: Team[];
  byId: Map<string, Team>;
  /** For dropdowns. */
  options: { value: string; label: string }[];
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
      options: teams.map((t) => ({ value: t.id, label: t.name })),
      status,
      error,
      refresh,
    }),
    [teams, status, error, refresh],
  );

  return <TeamsContext.Provider value={value}>{children}</TeamsContext.Provider>;
}

/** Teams the current user may open under « Équipes »: all for an admin, else those they manage. */
export function useManagedTeams(): { teams: Team[]; pending: boolean } {
  const { user } = useAuth();
  const { teams, status } = useTeams();
  return {
    teams: teams.filter((t) => user?.isAdmin || (user && t.managerId === user.id)),
    pending: teams.length === 0 && (status === 'idle' || status === 'loading'),
  };
}

/** Members and manager, each person once. */
export function teamPeople(team: Team): Set<string> {
  return new Set(team.managerId ? [team.managerId, ...team.memberIds] : team.memberIds);
}

/** As a member or as its manager. */
export function isInTeam(team: Team, userId: string | undefined): boolean {
  return !!userId && teamPeople(team).has(userId);
}

/** Team to pre-select on a new asset: the only one, or the only one this user is in. */
export function defaultTeam(teams: Team[], userId: string | undefined): Team | undefined {
  if (teams.length === 1) return teams[0];
  const own = teams.filter((t) => isInTeam(t, userId));
  return own.length === 1 ? own[0] : undefined;
}

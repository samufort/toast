import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { Assignee } from '@abritek/toast-shared';

import { useAuth } from '@/features/auth';
import { listAssignees } from '@/shared/api/api';

type AssigneesContextValue = {
  /** Empty when the current user lacks TASK_ASSIGN (the endpoint is gated). */
  assignees: Assignee[];
  byId: Map<string, Assignee>;
  options: { value: string; label: string }[];
  refresh: () => Promise<void>;
};

const AssigneesContext = createContext<AssigneesContextValue | null>(null);

export function useAssignees(): AssigneesContextValue {
  const ctx = useContext(AssigneesContext);
  if (!ctx) throw new Error('useAssignees must be used within AssigneesProvider');
  return ctx;
}

export function AssigneesProvider({ children }: { children: ReactNode }) {
  const { hasPermission } = useAuth();
  const canAssign = hasPermission('TASK_ASSIGN');
  const [assignees, setAssignees] = useState<Assignee[]>([]);

  const refresh = useCallback(async () => {
    if (!canAssign) {
      setAssignees([]);
      return;
    }
    try {
      setAssignees(await listAssignees());
    } catch {
      // Non-fatal: the assign dropdowns just stay empty.
      setAssignees([]);
    }
  }, [canAssign]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<AssigneesContextValue>(
    () => ({
      assignees,
      byId: new Map(assignees.map((a) => [a.id, a])),
      options: assignees.map((a) => ({ value: a.id, label: a.displayName ?? a.email })),
      refresh,
    }),
    [assignees, refresh],
  );

  return <AssigneesContext.Provider value={value}>{children}</AssigneesContext.Provider>;
}

import type { ReactNode } from 'react';

import { Forbidden, useAuth } from '@/features/auth';

import { useManagedTeams } from './teams-context';

/** Admins, and the managers of at least one team. */
export function RequireTeamManager({ children }: { children: ReactNode }) {
  const { teams, pending } = useManagedTeams();
  const { user } = useAuth();
  if (user?.isAdmin || teams.length > 0) return <>{children}</>;
  if (pending) {
    return (
      <div className="empty">
        <span className="spinner" />
      </div>
    );
  }
  return (
    <Forbidden message="Cette section est réservée aux administrateurs et aux gestionnaires d’équipe." />
  );
}

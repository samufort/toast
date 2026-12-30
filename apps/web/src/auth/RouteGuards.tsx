import type { ReactNode } from 'react';
import { useTaskAccess } from '../lib/task-access';
import { useManagedTeams } from '../lib/teams-context';
import { useAuth } from './AuthProvider';
import type { Permission } from './permissions';

function Forbidden({ message }: { message: string }) {
  return (
    <div className="empty">
      <h3>Accès refusé</h3>
      <p>{message}</p>
    </div>
  );
}

export function RequirePermission({
  permission,
  children,
}: {
  permission: Permission;
  children: ReactNode;
}) {
  const { hasPermission } = useAuth();
  if (!hasPermission(permission)) {
    return <Forbidden message="Vous n’avez pas la permission nécessaire pour cette page." />;
  }
  return <>{children}</>;
}

/** Task permissions, or a team whose tasks its members take themselves. */
export function RequireTaskAccess({ children }: { children: ReactNode }) {
  const { canEnter, pending } = useTaskAccess();
  if (pending) {
    return (
      <div className="empty">
        <span className="spinner" />
      </div>
    );
  }
  if (!canEnter) {
    return <Forbidden message="Vous n’avez pas la permission nécessaire pour cette page." />;
  }
  return <>{children}</>;
}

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
  return <Forbidden message="Cette section est réservée aux administrateurs et aux gestionnaires d’équipe." />;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user?.isAdmin) {
    return <Forbidden message="Cette section est réservée aux administrateurs." />;
  }
  return <>{children}</>;
}

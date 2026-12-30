import type { ReactNode } from 'react';

import type { Permission } from '@abritek/toast-shared';

import { useAuth } from './AuthProvider';

export function Forbidden({ message }: { message: string }) {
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

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user?.isAdmin) {
    return <Forbidden message="Cette section est réservée aux administrateurs." />;
  }
  return <>{children}</>;
}

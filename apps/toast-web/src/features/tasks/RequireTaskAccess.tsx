import type { ReactNode } from 'react';

import { Forbidden } from '@/features/auth';

import { useTaskAccess } from './task-access';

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

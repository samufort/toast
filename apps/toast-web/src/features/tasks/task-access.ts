import { useMemo } from 'react';

import type { AssetTask } from '@abritek/toast-shared';

import { useAuth } from '@/features/auth';
import { useTeams } from '@/features/teams';

type TaskRef = Pick<AssetTask, 'teamId' | 'assigneeId' | 'asset'>;

/** A task without its own team belongs to its asset's team. */
export function taskTeamId(task: Pick<TaskRef, 'teamId' | 'asset'>): string | null {
  return task.teamId ?? task.asset.teamId;
}

/**
 * Row-level task rights of the current user: flat permissions, plus full rights
 * on the tasks of the teams they manage and, as a member of a team with
 * `memberSelfAssign`, seeing its tasks, taking the unassigned ones and
 * executing them. Mirror of
 * apps/toast-api/src/asset-tasks/application/task-access.ts — keep both in sync.
 */
export function useTaskAccess() {
  const { user, hasPermission } = useAuth();
  const { teams, status } = useTeams();

  return useMemo(() => {
    const managed = new Set(teams.filter((t) => user && t.managerId === user.id).map((t) => t.id));
    const visible = new Set([
      ...managed,
      ...teams
        .filter((t) => user && t.memberSelfAssign && t.memberIds.includes(user.id))
        .map((t) => t.id),
    ]);
    const inTeams = (t: TaskRef) => {
      const teamId = taskTeamId(t);
      return teamId !== null && visible.has(teamId);
    };
    /** Same as canManage for a task handed to this team. */
    const canManageTeam = (teamId: string | null) =>
      hasPermission('TASK_MANAGE') || (teamId !== null && managed.has(teamId));
    const isMine = (t: TaskRef) => !!user && t.assigneeId === user.id;
    const canAssign = (t: TaskRef) =>
      hasPermission('TASK_ASSIGN') || managed.has(taskTeamId(t) ?? '');
    const canEnter = hasPermission('TASK_READ_OWN') || visible.size > 0;
    return {
      canEnter,
      /** Teams aren't loaded yet, so a "no" from `canEnter` isn't final. */
      pending: !canEnter && (status === 'idle' || status === 'loading'),
      /** The user only ever sees the tasks assigned to them. */
      onlyOwn: !hasPermission('TASK_READ_ALL') && visible.size === 0,
      canListAssignees: hasPermission('TASK_ASSIGN') || managed.size > 0,
      /** Assign this task to anyone. */
      canAssign,
      canManage: (t: TaskRef) => canManageTeam(taskTeamId(t)),
      canManageTeam,
      /** Take a free task for oneself. */
      canTake: (t: TaskRef) => t.assigneeId === null && inTeams(t),
      /** Hand one's own task back. */
      canRelease: (t: TaskRef) => isMine(t) && inTeams(t),
      canAct: (t: TaskRef) =>
        canAssign(t) ||
        (isMine(t) && hasPermission('TASK_READ_OWN')) ||
        ((isMine(t) || t.assigneeId === null) && inTeams(t)),
    };
  }, [user, hasPermission, teams, status]);
}

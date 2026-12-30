import { Prisma } from '@prisma/client';

import { hasPermission, type AuthUser } from '@abritek/toast-shared';

import type { PrismaService } from '../../shared/infrastructure/database/prisma.service';

/** What a task must carry for a rights check. */
export type TaskRef = {
  teamId: string | null;
  assigneeId: string | null;
  asset: { teamId: string | null };
};

/** A task without its own team belongs to its asset's team. */
export function taskTeamId(task: Pick<TaskRef, 'teamId' | 'asset'>): string | null {
  return task.teamId ?? task.asset.teamId;
}

/** Same rule as `taskTeamId`, as a query. */
export function whereTaskTeam(teamIds: string[]): Prisma.AssetTaskWhereInput {
  return {
    OR: [{ teamId: { in: teamIds } }, { teamId: null, asset: { teamId: { in: teamIds } } }],
  };
}

/**
 * Row-level task rights of one user. Flat permissions apply to every task; on
 * top of them, a team's manager fully manages its tasks, and in a team with
 * `memberSelfAssign` the members see its tasks, take unassigned ones for
 * themselves and execute them.
 * Mirrored on the web by `useTaskAccess` — keep both in sync.
 */
export class TaskAccess {
  /** Teams whose tasks this user sees: managed, or self-serve as a member. */
  private readonly teamIds: Set<string>;

  constructor(
    private readonly actor: AuthUser,
    private readonly managedTeamIds: Set<string>,
    selfServeTeamIds: Set<string>,
  ) {
    this.teamIds = new Set([...managedTeamIds, ...selfServeTeamIds]);
  }

  static async load(prisma: PrismaService, actor: AuthUser): Promise<TaskAccess> {
    const teams = await prisma.team.findMany({
      where: {
        OR: [
          { managerId: actor.id },
          { memberSelfAssign: true, members: { some: { id: actor.id } } },
        ],
      },
      select: { id: true, managerId: true },
    });
    const ids = (managed: boolean) =>
      new Set(teams.filter((t) => (t.managerId === actor.id) === managed).map((t) => t.id));
    return new TaskAccess(actor, ids(true), ids(false));
  }

  get readsAll(): boolean {
    return hasPermission(this.actor, 'TASK_READ_ALL');
  }

  /** Sees at least one team's tasks beyond their permissions. */
  get hasTeams(): boolean {
    return this.teamIds.size > 0;
  }

  /** May open the task list at all (its content is then scoped by `where`). */
  get canEnter(): boolean {
    return hasPermission(this.actor, 'TASK_READ_OWN') || this.hasTeams;
  }

  /** May pick an assignee, on at least some tasks. */
  get canListAssignees(): boolean {
    return hasPermission(this.actor, 'TASK_ASSIGN') || this.managedTeamIds.size > 0;
  }

  canRead(task: TaskRef): boolean {
    return this.readsAll || this.inTeams(task) || this.isOwn(task);
  }

  /** Transition a task, add execution notes. A colleague's task stays theirs. */
  canAct(task: TaskRef): boolean {
    return (
      this.canAssign(task) || this.isOwn(task) || (task.assigneeId === null && this.inTeams(task))
    );
  }

  /** Create, edit, remove, delete someone else's note. */
  canManage(task: TaskRef): boolean {
    return hasPermission(this.actor, 'TASK_MANAGE') || this.isManager(task);
  }

  /** Assign to anyone if allowed; else only take a free task, or hand one's own back. */
  canAssignTo(task: TaskRef, assigneeId: string | null): boolean {
    if (this.canAssign(task)) return true;
    if (!this.inTeams(task)) return false;
    const me = this.actor.id;
    return (
      (task.assigneeId === null && assigneeId === me) ||
      (task.assigneeId === me && assigneeId === null)
    );
  }

  /** `canRead` as a query. */
  where(): Prisma.AssetTaskWhereInput {
    if (this.readsAll) return {};
    const or: Prisma.AssetTaskWhereInput[] = [whereTaskTeam([...this.teamIds])];
    if (hasPermission(this.actor, 'TASK_READ_OWN')) or.push({ assigneeId: this.actor.id });
    return { OR: or };
  }

  private canAssign(task: TaskRef): boolean {
    return hasPermission(this.actor, 'TASK_ASSIGN') || this.isManager(task);
  }

  private isManager(task: TaskRef): boolean {
    const teamId = taskTeamId(task);
    return teamId !== null && this.managedTeamIds.has(teamId);
  }

  private inTeams(task: TaskRef): boolean {
    const teamId = taskTeamId(task);
    return teamId !== null && this.teamIds.has(teamId);
  }

  private isOwn(task: TaskRef): boolean {
    return (
      task.assigneeId === this.actor.id &&
      (hasPermission(this.actor, 'TASK_READ_OWN') || this.inTeams(task))
    );
  }
}

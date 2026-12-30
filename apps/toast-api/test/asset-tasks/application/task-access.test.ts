import type { AuthUser, Permission } from '@abritek/toast-shared';

import { TaskAccess, type TaskRef } from '@/asset-tasks/application/task-access';

const access = (permissions: Permission[], managed: string[] = [], selfServe: string[] = []) => {
  const me: AuthUser = {
    id: 'me',
    email: 'me@example.test',
    displayName: null,
    isAdmin: false,
    permissions,
  };
  return new TaskAccess(me, new Set(managed), new Set(selfServe));
};

const task = (assigneeId: string | null, teamId: string | null = null): TaskRef => ({
  teamId,
  assigneeId,
  asset: { teamId: 'mechanics' },
});

it('limits TASK_READ_OWN to the tasks assigned to the user', () => {
  const own = access(['TASK_READ_OWN']);
  expect(own.canAct(task('me'))).toBe(true);
  expect(own.canRead(task('colleague'))).toBe(false);
  expect(own.canManage(task('me'))).toBe(false);
});

it('lets a manager run the tasks of the team, inherited from the asset or not', () => {
  const manager = access([], ['mechanics']);
  expect(manager.canManage(task('colleague'))).toBe(true);
  expect(manager.canAssignTo(task('colleague'), 'other')).toBe(true);
  expect(manager.canRead(task(null, 'it'))).toBe(false);
});

it('lets self-serve members take free tasks but not a colleague’s', () => {
  const member = access([], [], ['mechanics']);
  expect(member.canAssignTo(task(null), 'me')).toBe(true);
  expect(member.canAssignTo(task(null), 'colleague')).toBe(false);
  expect(member.canAct(task('colleague'))).toBe(false);
  expect(member.canRead(task('colleague'))).toBe(true);
});

import { hasPermission, type AuthUser, type Permission } from '@abritek/toast-shared';

const user = (permissions: Permission[], isAdmin = false): AuthUser => ({
  id: 'u1',
  email: 'u1@example.test',
  displayName: null,
  isAdmin,
  permissions,
});

it('follows implied permissions transitively', () => {
  expect(hasPermission(user(['PHYSICAL_ASSET_MANAGE']), 'TASK_READ_OWN')).toBe(true);
  expect(hasPermission(user(['TASK_READ_ALL']), 'TASK_ASSIGN')).toBe(false);
  expect(hasPermission(user(['SOFTWARE_ASSET_MANAGE']), 'PHYSICAL_ASSET_READ')).toBe(false);
});

it('grants everything to admins and nothing to visitors', () => {
  expect(hasPermission(user([], true), 'ASSET_TYPE_MANAGE')).toBe(true);
  expect(hasPermission(null, 'TASK_READ_OWN')).toBe(false);
});

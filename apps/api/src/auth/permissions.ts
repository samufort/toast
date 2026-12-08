import { Permission } from '@prisma/client';

/**
 * Implication rules: holding a permission grants all permissions in its list,
 * transitively (TASK_MANAGE → TASK_ASSIGN → TASK_READ_ALL → TASK_READ_OWN).
 *
 * Asset permissions imply the matching task permissions so existing asset
 * managers keep full control of the tasks on their assets; task-only users
 * (technicians) can hold TASK_READ_OWN without seeing the asset inventory.
 */
const IMPLIES: Partial<Record<Permission, Permission[]>> = {
  PHYSICAL_ASSET_MANAGE: ['PHYSICAL_ASSET_READ', 'TASK_MANAGE'],
  PHYSICAL_ASSET_READ: ['TASK_READ_ALL'],
  TASK_MANAGE: ['TASK_ASSIGN'],
  TASK_ASSIGN: ['TASK_READ_ALL'],
  TASK_READ_ALL: ['TASK_READ_OWN'],
  SOFTWARE_ASSET_MANAGE: ['SOFTWARE_ASSET_READ'],
};

export function expandPermissions(perms: Permission[]): Set<Permission> {
  const out = new Set<Permission>();
  const stack = [...perms];
  while (stack.length) {
    const p = stack.pop() as Permission;
    if (out.has(p)) continue;
    out.add(p);
    for (const implied of IMPLIES[p] ?? []) stack.push(implied);
  }
  return out;
}

export type AuthUser = {
  id: string;
  email: string;
  displayName: string | null;
  isAdmin: boolean;
  permissions: Permission[];
};

export function hasPermission(user: AuthUser, required: Permission): boolean {
  if (user.isAdmin) return true;
  return expandPermissions(user.permissions).has(required);
}

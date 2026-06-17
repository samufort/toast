import { Permission } from '@prisma/client';

/**
 * Implication rules: holding a permission grants all permissions in its list.
 * Add new families here (e.g. SOFTWARE_ASSET_MANAGE → SOFTWARE_ASSET_READ,
 * TASK_MANAGE → TASK_ASSIGN, TASK_ASSIGN → TASK_READ_ALL → TASK_READ_OWN).
 */
const IMPLIES: Partial<Record<Permission, Permission[]>> = {
  PHYSICAL_ASSET_MANAGE: ['PHYSICAL_ASSET_READ'],
};

export function expandPermissions(perms: Permission[]): Set<Permission> {
  const out = new Set<Permission>(perms);
  for (const p of perms) {
    for (const implied of IMPLIES[p] ?? []) out.add(implied);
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

export const PERMISSIONS = [
  'PHYSICAL_ASSET_READ',
  'PHYSICAL_ASSET_MANAGE',
  'ASSET_TYPE_MANAGE',
  'TASK_READ_OWN',
  'TASK_READ_ALL',
  'TASK_ASSIGN',
  'TASK_MANAGE',
  'SOFTWARE_ASSET_READ',
  'SOFTWARE_ASSET_MANAGE',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Holding a permission also grants the ones listed here, transitively. */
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

export function hasPermission(user: AuthUser | null, required: Permission): boolean {
  if (!user) return false;
  if (user.isAdmin) return true;
  return expandPermissions(user.permissions).has(required);
}

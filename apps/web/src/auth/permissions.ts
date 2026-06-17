export const PERMISSIONS = [
  'PHYSICAL_ASSET_READ',
  'PHYSICAL_ASSET_MANAGE',
  'ASSET_TYPE_MANAGE',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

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

export function hasPermission(user: AuthUser | null, required: Permission): boolean {
  if (!user) return false;
  if (user.isAdmin) return true;
  return expandPermissions(user.permissions).has(required);
}

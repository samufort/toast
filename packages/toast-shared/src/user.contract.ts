import type { Permission } from './permissions.js';

export type ManagedUser = {
  id: string;
  email: string;
  azureOid: string | null;
  displayName: string | null;
  isAdmin: boolean;
  permissions: Permission[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
};

export type CreateUserPayload = {
  email: string;
  displayName?: string;
  isAdmin?: boolean;
  permissions?: Permission[];
};

export type UpdateUserPayload = Omit<CreateUserPayload, 'email'>;

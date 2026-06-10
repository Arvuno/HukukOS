/**
 * Role-Based Access Control.
 *
 * Roles are simple strings. The set of permissions is explicit and small.
 * Add roles only when a real authorization distinction requires it.
 */
export type Role = 'admin' | 'lawyer' | 'user' | 'agent';

export type Permission =
  | 'cases:read'
  | 'cases:write'
  | 'documents:read'
  | 'documents:write'
  | 'documents:finalize'
  | 'precedents:write'
  | 'sources:read'
  | 'sources:write'
  | 'admin:users'
  | 'evidence:read'
  | 'evidence:write'
  | 'evidence:finalize';

const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  user: new Set<Permission>([
    'cases:read',
    'cases:write',
    'documents:read',
    'documents:write',
    'evidence:read',
    'evidence:write',
  ]),
  lawyer: new Set<Permission>([
    'cases:read',
    'cases:write',
    'documents:read',
    'documents:write',
    'documents:finalize',
    'precedents:write',
    'sources:read',
    'evidence:read',
    'evidence:write',
    'evidence:finalize',
  ]),
  agent: new Set<Permission>(['cases:read', 'documents:read', 'sources:read', 'evidence:read']),
  admin: new Set<Permission>([
    'cases:read',
    'cases:write',
    'documents:read',
    'documents:write',
    'documents:finalize',
    'precedents:write',
    'sources:read',
    'sources:write',
    'admin:users',
    'evidence:read',
    'evidence:write',
    'evidence:finalize',
  ]),
};

export function permissionsFor(role: Role): readonly Permission[] {
  return Array.from(ROLE_PERMISSIONS[role]);
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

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
  | 'admin:users';

const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  user: new Set<Permission>(['cases:read', 'cases:write', 'documents:read', 'documents:write']),
  lawyer: new Set<Permission>([
    'cases:read',
    'cases:write',
    'documents:read',
    'documents:write',
    'documents:finalize',
    'precedents:write',
    'sources:read',
  ]),
  agent: new Set<Permission>(['cases:read', 'documents:read', 'sources:read']),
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
  ]),
};

export function permissionsFor(role: Role): readonly Permission[] {
  return Array.from(ROLE_PERMISSIONS[role]);
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

import { describe, it, expect } from 'vitest';
import { hasPermission, permissionsFor } from './rbac.js';

describe('RBAC', () => {
  it('user can read/write own cases and documents', () => {
    expect(hasPermission('user', 'cases:read')).toBe(true);
    expect(hasPermission('user', 'cases:write')).toBe(true);
    expect(hasPermission('user', 'documents:write')).toBe(true);
    expect(hasPermission('user', 'documents:finalize')).toBe(false);
    expect(hasPermission('user', 'admin:users')).toBe(false);
  });

  it('lawyer can finalize documents but not manage users', () => {
    expect(hasPermission('lawyer', 'documents:finalize')).toBe(true);
    expect(hasPermission('lawyer', 'admin:users')).toBe(false);
  });

  it('admin has all permissions', () => {
    for (const p of permissionsFor('admin')) {
      expect(hasPermission('admin', p)).toBe(true);
    }
  });

  it('agent is read-only', () => {
    expect(hasPermission('agent', 'cases:read')).toBe(true);
    expect(hasPermission('agent', 'cases:write')).toBe(false);
  });
});

describe('evidence permissions', () => {
  it('user has evidence:read and evidence:write only', () => {
    const p = permissionsFor('user');
    expect(p).toContain('evidence:read');
    expect(p).toContain('evidence:write');
    expect(p).not.toContain('evidence:finalize');
  });

  it('lawyer has all three', () => {
    expect(hasPermission('lawyer', 'evidence:read')).toBe(true);
    expect(hasPermission('lawyer', 'evidence:write')).toBe(true);
    expect(hasPermission('lawyer', 'evidence:finalize')).toBe(true);
  });

  it('agent has evidence:read only', () => {
    expect(hasPermission('agent', 'evidence:read')).toBe(true);
    expect(hasPermission('agent', 'evidence:write')).toBe(false);
    expect(hasPermission('agent', 'evidence:finalize')).toBe(false);
  });

  it('admin has all three', () => {
    expect(hasPermission('admin', 'evidence:read')).toBe(true);
    expect(hasPermission('admin', 'evidence:write')).toBe(true);
    expect(hasPermission('admin', 'evidence:finalize')).toBe(true);
  });
});

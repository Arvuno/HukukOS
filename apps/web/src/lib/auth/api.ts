/**
 * Auth API client. Thin wrapper around the existing `request` helper
 * that calls /v1/auth/* and /v1/orgs/*.
 */
import { z } from 'zod';
import { request } from '@/lib/api/client';
import type { Membership } from './session';

const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  fullName: z.string().nullable().optional(),
  defaultRole: z.enum(['owner', 'admin', 'lawyer', 'paralegal', 'citizen', 'viewer']),
});

const MembershipSchema = z.object({
  orgId: z.string().uuid(),
  role: UserSchema.shape.defaultRole,
  name: z.string(),
  slug: z.string(),
});

const MeResponseSchema = z.object({
  user: UserSchema,
  memberships: z.array(MembershipSchema),
  activeOrgId: z.string().uuid().nullable(),
  activeRole: UserSchema.shape.defaultRole,
});

const LoginResponseSchema = z.object({
  userId: z.string().uuid(),
  refreshTokenId: z.string().uuid(),
  expiresAt: z.string(),
  csrfToken: z.string(),
});

const RegisterResponseSchema = z.object({ userId: z.string().uuid() });

const SelectOrgResponseSchema = z.object({
  accessToken: z.string(),
  activeRole: UserSchema.shape.defaultRole,
});

const ListOrgsResponseSchema = z.object({
  items: z.array(MembershipSchema),
});

export const authApi = {
  /** Throws on 401 (no session). Returns a fresh session shape. */
  me(opts?: { signal?: AbortSignal }) {
    return request(MeResponseSchema, 'GET', '/v1/auth/me', undefined, opts);
  },
  register(email: string, password: string) {
    return request(RegisterResponseSchema, 'POST', '/v1/auth/register', {
      email,
      password,
    });
  },
  login(email: string, password: string) {
    return request(LoginResponseSchema, 'POST', '/v1/auth/login', {
      email,
      password,
    });
  },
  logout() {
    return request(z.unknown(), 'POST', '/v1/auth/logout');
  },
  listOrgs() {
    return request(ListOrgsResponseSchema, 'GET', '/v1/orgs');
  },
  /**
   * Mark an org as active. Returns a new access token bound to the
   * org role; the caller (this lib) stores the token in memory and
   * the AuthContext re-reads /me.
   */
  selectOrg(orgId: string) {
    return request(SelectOrgResponseSchema, 'POST', `/v1/orgs/${orgId}/select`);
  },
};

export type { Membership };

/**
 * Authenticated session shape returned by GET /v1/auth/me.
 */
export interface AuthUser {
  id: string;
  email: string;
  fullName: string | null;
  defaultRole:
    | 'owner'
    | 'admin'
    | 'lawyer'
    | 'paralegal'
    | 'citizen'
    | 'viewer';
}

export interface Membership {
  orgId: string;
  role: AuthUser['defaultRole'];
  name: string;
  slug: string;
}

export interface Session {
  user: AuthUser;
  memberships: Membership[];
  activeOrgId: string | null;
  activeRole: AuthUser['defaultRole'];
}

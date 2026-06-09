# HukukOS Authentication, Organizations, and Mode — Design Spec

| Field | Value |
|---|---|
| Status | APPROVED — sections 1–5 |
| Date | 2026-06-09 |
| Owner | HukukOS engineering |
| Target branch | `main` |
| Implementation | 6 sliced PRs (PR1 → PR6) |
| Supersedes | `docs/superpowers/specs/2026-06-08-hukukos-safety-guardrails-design.md` (sections 1–7 only; sections 8–11 remain valid and ship in a follow-up spec) |

---

## 1. Decisions Locked

| # | Decision | Rationale |
|---|---|---|
| D1 | One 6-value role enum `{owner, admin, lawyer, paralegal, citizen, viewer}`, reused in BOTH `users.role` (default) AND `organization_members.role` (per-org) | A user is one role globally and a possibly-different role inside each org they belong to. Citizen matters owned personally use `users.role`; org-scoped matters use `organization_members.role`. |
| D2 | Supersede the safety-guardrails RBAC redesign (5 roles, 9 permissions) with this 6-role model | The user deliverable lists 6 roles including `admin` and `paralegal`, which the safety-guardrails spec did not have. Maintaining both would be duplication. |
| D3 | Adapter-ready auth in `@hukukos/auth`: `AuthProvider` interface, `LocalPasswordProvider` first impl, no external library (no Auth.js / no Lucia / no Clerk) | Reuses existing argon2 + jose; swap path is one class change. |
| D4 | Mode is per-organization, derived from the active org's role for the user | Switching orgs switches the mode. No client-side toggle. Server is authoritative. |
| D5 | Matter access is org-wide visibility; role gates handle action-level permissions. No per-matter ACL in v1 | Matches "all matter data must be organization-scoped" literally. Per-matter ACL is a future phase. |
| D6 | The "lawyer mode" capability list (edit facts, override domain, select sources, choose templates, edit citations, review notes, mark reviewed, generate memo, compare precedents) gates UI affordances AND API endpoints | The two layers must agree; tests in §4 enforce parity. |
| D7 | The "citizen mode" capability list (guided intake, answer missing questions, upload evidence, generate draft, export draft, see warnings) is the default UX; the affordances are always mounted but the controls are read-only or hidden in lawyer mode where the user-facing semantics differ | The `Mode` resolver is the single source of truth. |
| D8 | Last-owner protection: a request to demote or remove the only `owner` of an org returns 409 `LAST_OWNER` | Prevents an org from becoming orphaned. |
| D9 | MCP tokens gain `organization_id` (nullable for personal tokens, set for org tokens). Old path `POST /v1/mcp/tokens` returns 410; new path is `POST /v1/orgs/:id/mcp-tokens` | Per-organization MCP tokens were an explicit deliverable. |
| D10 | 6 PRs, in dependency order, each independently mergeable; the only migration is in PR1 | PR1 must run `pnpm --filter @hukukos/database migrate` on staging before merge. |
| D11 | Refresh tokens are stored in the existing `refresh_tokens` table. The web app uses an HttpOnly `hukukos_rt` cookie for the refresh token, holds the access token in memory, and refreshes via `POST /v1/auth/refresh-access` on 401 | CSRF mitigated with SameSite=Lax + a double-submit `x-csrf` token for state-changing requests. |
| D12 | The current `ModeContext` (localStorage) is removed. The `localStorage` value is no longer the source of truth | The server is authoritative; client mirrors it. |

### Out of scope (deferred)

- Real OAuth (Google / Microsoft / e-Devlet) — deferred to a follow-up spec that adds an `OauthProvider` implementing the same `AuthProvider` interface.
- Per-matter access control lists — deferred until law-firm customers ask for it.
- Real CAPTCHA verification — safety-guardrails PR5 placeholder remains.
- Hard-delete retention runner — safety-guardrails PR3 placeholder remains.

---

## 2. Data Model

### 2.1 New / changed enums

```ts
// packages/database/src/schema/enums.ts
export const roleEnum = pgEnum('role', [
  'owner', 'admin', 'lawyer', 'paralegal', 'citizen', 'viewer',
]);
```

`userRoleEnum` and `orgRoleEnum` are dropped. Both `users.role` and `organization_members.role` reference `roleEnum`. The `system` value previously in `user_role` is mapped to `system` in a follow-up (it is not part of the 6-role surface; it survives only for the dev seed).

### 2.2 Changed tables

- `users.role` → `roleEnum` (default `'citizen'`).
- `organization_members.role` → `roleEnum` (default `'citizen'`). New columns:
  - `invited_by_user_id uuid REFERENCES users.id` (nullable).
  - `removed_by_user_id uuid REFERENCES users.id` (nullable).
- `mcp_tokens` gains:
  - `organization_id uuid REFERENCES organizations.id ON DELETE CASCADE` (nullable for personal tokens).
  - Index on `(organization_id)`.

### 2.3 New table: `invitations`

```ts
export const invitations = pgTable(
  'invitations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    email: varchar('email', { length: 320 }).notNull(),
    role: roleEnum('role').notNull(),
    /** SHA-256 of the invitation token. Raw value is never stored. */
    tokenHash: text('token_hash').notNull(),
    invitedByUserId: uuid('invited_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    tokenHashUnique: uniqueIndex('invitations_token_hash_unique').on(t.tokenHash),
    orgIdx: index('invitations_org_idx').on(t.organizationId),
    emailIdx: index('invitations_email_idx').on(t.email),
  }),
);
```

### 2.4 Migration: `0002_roles_v2.sql`

```sql
-- 1. New enum
CREATE TYPE role AS ENUM (
  'owner', 'admin', 'lawyer', 'paralegal', 'citizen', 'viewer'
);

-- 2. Add organization_id to mcp_tokens
ALTER TABLE mcp_tokens
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS mcp_tokens_organization_id_idx ON mcp_tokens (organization_id);

-- 3. Switch users.role to the new enum (cast via text)
ALTER TABLE users
  ALTER COLUMN role DROP DEFAULT,
  ALTER COLUMN role TYPE role USING (
    CASE role::text
      WHEN 'admin'  THEN 'owner'
      WHEN 'user'   THEN 'citizen'
      WHEN 'agent'  THEN 'viewer'
      WHEN 'lawyer' THEN 'lawyer'
      WHEN 'system' THEN 'citizen'  -- 'system' collapses to 'citizen' in v1
      ELSE 'citizen'
    END::role
  ),
  ALTER COLUMN role SET DEFAULT 'citizen';

-- 4. Switch organization_members.role to the new enum
ALTER TABLE organization_members
  ALTER COLUMN role DROP DEFAULT,
  ALTER COLUMN role TYPE role USING (
    CASE role::text
      WHEN 'owner'      THEN 'owner'
      WHEN 'admin'      THEN 'admin'
      WHEN 'lawyer'     THEN 'lawyer'
      WHEN 'paralegal'  THEN 'paralegal'
      WHEN 'member'     THEN 'citizen'
      ELSE 'citizen'
    END::role
  ),
  ALTER COLUMN role SET DEFAULT 'citizen';

-- 5. Drop the old enums (forward-only after this point)
DROP TYPE IF EXISTS user_role;
DROP TYPE IF EXISTS org_role;

-- 6. New audit columns on organization_members
ALTER TABLE organization_members
  ADD COLUMN IF NOT EXISTS invited_by_user_id uuid REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS removed_by_user_id  uuid REFERENCES users(id);

-- 7. New table: invitations
CREATE TABLE IF NOT EXISTS invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email varchar(320) NOT NULL,
  role role NOT NULL,
  token_hash text NOT NULL,
  invited_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  expires_at timestamp with time zone NOT NULL,
  accepted_at timestamp with time zone,
  revoked_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS invitations_token_hash_unique ON invitations (token_hash);
CREATE INDEX IF NOT EXISTS invitations_org_idx  ON invitations (organization_id);
CREATE INDEX IF NOT EXISTS invitations_email_idx ON invitations (email);
```

The `system` → `citizen` collapse is the only lossy mapping. Since `system` was reserved for internal worker actors (never user-facing) and the codebase does not currently use it, this is safe.

### 2.5 Schema barrel

`packages/database/src/schema/index.ts` adds `export * from './invitations.js';` and the existing exports stay.

---

## 3. Auth and Session Model

### 3.1 `@hukukos/auth` package shape

```ts
// packages/auth/src/rbac.ts
export type Role = 'owner' | 'admin' | 'lawyer' | 'paralegal' | 'citizen' | 'viewer';

export type Permission =
  | 'cases:read' | 'cases:write'
  | 'documents:read' | 'documents:write' | 'documents:finalize'
  | 'precedents:write'
  | 'sources:read' | 'sources:write'
  | 'audit:read'
  | 'matter:delete'
  | 'admin:users'
  | 'org:manage_members'  // NEW: add / change-role / remove members, manage invites
  | 'org:manage_settings' // NEW: edit org name, description, slug
  | 'mcp:issue_tokens';   // NEW: create / list / revoke MCP tokens

const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  owner:     new Set<Permission>(['cases:read','cases:write','documents:read','documents:write','documents:finalize','precedents:write','sources:read','sources:write','audit:read','matter:delete','admin:users','org:manage_members','org:manage_settings','mcp:issue_tokens']),
  admin:     new Set<Permission>(['cases:read','cases:write','documents:read','documents:write','documents:finalize','precedents:write','sources:read','sources:write','audit:read','org:manage_members','org:manage_settings','mcp:issue_tokens']),
  lawyer:    new Set<Permission>(['cases:read','cases:write','documents:read','documents:write','documents:finalize','precedents:write','sources:read','audit:read']),
  paralegal: new Set<Permission>(['cases:read','cases:write','documents:read','documents:write','sources:read']),
  citizen:   new Set<Permission>(['cases:read','cases:write','documents:read','documents:write','sources:read']),
  viewer:    new Set<Permission>(['cases:read','documents:read','sources:read']),
};
```

**`audit:read` scope:** the permission gates the audit-log route. The route handler additionally scopes the result to the caller's own actions (`actor_user_id = self`) for `viewer`, `lawyer`, and `admin`; only `owner` sees org-wide audit. This is the safer interpretation.

```ts
// packages/auth/src/role-order.ts
export const ROLE_ORDER = ['citizen', 'viewer', 'paralegal', 'lawyer', 'admin', 'owner'] as const;
export function roleAtLeast(actual: Role, minimum: Role): boolean { ... }
```

### 3.2 `AuthProvider` interface

```ts
// packages/auth/src/provider.ts
export interface AuthProvider {
  register(input: { email: string; password: string; fullName?: string }):
    Promise<Result<{ userId: string }, AuthError | ValidationError>>;
  login(input: { email: string; password: string }):
    Promise<Result<{ userId: string; refreshToken: string; refreshTokenId: string; expiresAt: Date }, AuthError>>;
  refresh(input: { refreshToken: string }):
    Promise<Result<{ userId: string; refreshToken: string; refreshTokenId: string; expiresAt: Date }, AuthError>>;
  logout(input: { refreshTokenId: string }): Promise<Result<void, AuthError>>;
  /** Re-sign an access token for the given (user, active org) pair. */
  mintAccessToken(input: { userId: string; email: string; defaultRole: Role; org: string | null; orgRole: Role | null }): Promise<string>;
  /** Verify and decode an access token. */
  verifyAccessToken(token: string): Promise<Result<AccessTokenClaims, AuthError>>;
}
```

### 3.3 `LocalPasswordProvider`

Lives in `packages/auth/src/local-password-provider.ts`. Uses the existing `argon2` (from `password.ts`) and `jose` (from `jwt.ts`). Persists refresh tokens via a small `RefreshTokenRepository` that the API app provides as a constructor dep:

```ts
export interface RefreshTokenRepository {
  insert(input: { userId: string; tokenHash: string; expiresAt: Date }): Promise<{ id: string }>;
  findByHash(tokenHash: string): Promise<{ id: string; userId: string; revokedAt: Date | null; expiresAt: Date } | null>;
  revoke(id: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
}
```

The `LocalPasswordProvider`:
- On `register`: hashes the password with argon2id, inserts a `users` row with `role='citizen'`, returns the new user id.
- On `login`: looks up the user by email, verifies the password hash, mints a refresh token, persists it, returns it.
- On `refresh`: looks up by hash; rejects if revoked, expired, or unknown. Rotates: revokes the old, mints a new one. Reuse of a revoked token revokes ALL the user's sessions (defense against stolen-token replay).
- On `logout`: revokes a single token by id.
- `mintAccessToken` and `verifyAccessToken` delegate to `TokenService` with the updated `AccessTokenClaims` shape (next section).

### 3.4 Updated access token claims

```ts
export interface AccessTokenClaims extends JWTPayload {
  sub: string;            // user id
  email: string;
  role: Role;             // active role (users.role if no org, else organization_members.role)
  org: string | null;     // active org id (null = personal scope)
  orgRole: Role | null;   // explicit per-org role; null if no active org
  orgSelectedAt: number;  // epoch ms when the active org was last switched (used for staleness)
}
```

JWT TTL stays at 15m. Refresh TTL stays at 7d.

### 3.5 HTTP cookie / header strategy

- The web app stores the refresh token in an **HttpOnly, Secure, SameSite=Lax** cookie named `hukukos_rt`. The path is `/v1/auth` so the cookie is only sent to the auth endpoints.
- The access token is held in a module-level ref in `apps/web/src/lib/auth/auth-client.ts` (not React state) and sent as `Authorization: Bearer` on every API call.
- State-changing endpoints require a double-submit CSRF token in `x-csrf`. The web app reads it from a separate HttpOnly cookie `hukukos_csrf` (set on first auth) and mirrors it in the `x-csrf` header. The middleware verifies equality.
- The MCP server continues to use `Authorization: Bearer <mcp_token>`; the cookie is never sent to it (different origin in production, `credentials: 'omit'` in fetchers).
- The placeholder auth middleware is replaced. The `testOnly` flag in `apps/api/src/middleware/auth.ts` is preserved but only used by `apps/api/tests/*` (and gated by `NODE_ENV !== 'production'`).

### 3.6 Middleware

```ts
// apps/api/src/middleware/auth.ts
export interface AuthConfig {
  testOnly?: boolean;
  public?: boolean;
}

export function registerAuth(app: FastifyInstance, cfg: AuthConfig): void;
export function requirePermission(permission: Permission): preHandler;
export function requireOrgRole(min: Role): preHandler;  // NEW
```

`requireOrgRole('lawyer')` reads the active org role from `req.requestContext.orgRole`. If the user has no active org, the guard returns 403 `ORG_CONTEXT_REQUIRED`. `requirePermission` checks the permission table defined in §3.1 (14 permissions). The set is a superset of the safety-guardrails spec; the new permissions (`org:manage_members`, `org:manage_settings`, `mcp:issue_tokens`) are the auth/org additions.

### 3.7 New routes

| Method | Path | Guard | Purpose |
|---|---|---|---|
| POST | `/v1/auth/register` | public | Create a user. Returns 201 with the user id. |
| POST | `/v1/auth/login` | public, `rateLimit: 'auth.login'` | Issue refresh + access tokens. |
| POST | `/v1/auth/refresh` | public (token in body) | Rotate refresh token. |
| POST | `/v1/auth/refresh-access` | session (refresh cookie) | Re-sign an access token for the current `x-organization-id`. |
| POST | `/v1/auth/logout` | session | Revoke the current refresh token. |
| GET | `/v1/auth/me` | session | Current user, default role, all memberships, active org. |
| GET | `/v1/orgs` | session | List the caller's org memberships. |
| POST | `/v1/orgs` | session | Create an org. Caller becomes `owner`. |
| GET | `/v1/orgs/:id` | session + member | Org details. |
| POST | `/v1/orgs/:id/select` | session + member | Mark org active; re-signs the access token. |
| PATCH | `/v1/orgs/:id` | `requireOrgRole('admin')` | Update org name, description, slug. |
| GET | `/v1/orgs/:id/members` | `requirePermission('cases:read')` + member | List members. |
| POST | `/v1/orgs/:id/members` | `requirePermission('org:manage_members')` | Add a member directly. |
| PATCH | `/v1/orgs/:id/members/:userId` | `requirePermission('org:manage_members')` | Change role. |
| DELETE | `/v1/orgs/:id/members/:userId` | `requirePermission('org:manage_members')` | Remove member. |
| GET | `/v1/orgs/:id/invites` | `requirePermission('org:manage_members')` | List pending + accepted invites. |
| POST | `/v1/orgs/:id/invites` | `requirePermission('org:manage_members')` | Create an invite. Returns the raw invite URL once. |
| DELETE | `/v1/orgs/:id/invites/:inviteId` | `requirePermission('org:manage_members')` | Revoke an invite. |
| POST | `/v1/invites/:tokenHash/accept` | session | Accept an invite (creates membership). |
| GET | `/v1/orgs/:id/mcp-tokens` | `requirePermission('mcp:issue_tokens')` | List org MCP tokens. |
| POST | `/v1/orgs/:id/mcp-tokens` | `requirePermission('mcp:issue_tokens')` | Mint a new org MCP token. |
| DELETE | `/v1/orgs/:id/mcp-tokens/:tokenId` | `requirePermission('mcp:issue_tokens')` | Revoke. |
| POST | `/v1/mcp/tokens` | — | **Deprecated.** Returns 410 with `Deprecation: true` header. |

### 3.8 Audit coverage

| Action | Where | Resource kind |
|---|---|---|
| `auth.register` | `auth.ts` POST `/register` | user |
| `auth.login` | `auth.ts` POST `/login` | user |
| `auth.logout` | `auth.ts` POST `/logout` | session |
| `org.create` | `orgs.ts` POST `/orgs` | organization |
| `org.update` | `orgs.ts` PATCH `/orgs/:id` | organization |
| `org.select` | `orgs.ts` POST `/orgs/:id/select` | organization |
| `org.member.add` | `members.ts` POST | organization_member |
| `org.member.change_role` | `members.ts` PATCH | organization_member |
| `org.member.remove` | `members.ts` DELETE | organization_member |
| `org.member.last_owner_block` | `services/last-owner.ts` | organization (deny) |
| `invite.create` | `invitations.ts` POST | invitation |
| `invite.accept` | `invitations.ts` POST `/accept` | invitation |
| `invite.revoke` | `invitations.ts` DELETE | invitation |
| `mcp.token.create` | `orgs-mcp-tokens.ts` POST | mcp_token |
| `mcp.token.revoke` | `orgs-mcp-tokens.ts` DELETE | mcp_token |
| `auth.refresh_token.reuse_detected` | `LocalPasswordProvider` | user |

---

## 4. UI: Settings, Mode, MCP Tokens

### 4.1 New web app structure

```
apps/web/src/
├── app/
│   ├── (app)/
│   │   ├── settings/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx                 # redirect → /settings/profile
│   │   │   ├── profile/page.tsx
│   │   │   ├── organization/page.tsx
│   │   │   ├── team/page.tsx
│   │   │   ├── invites/page.tsx
│   │   │   └── mcp-tokens/page.tsx
│   │   └── (workspace)/...              # unchanged
│   ├── login/page.tsx
│   └── register/page.tsx
├── lib/
│   ├── auth/
│   │   ├── auth-provider.ts
│   │   ├── auth-context.tsx
│   │   ├── auth-client.ts
│   │   └── csrf.ts
│   ├── org/
│   │   ├── org-context.tsx
│   │   ├── org-client.ts
│   │   └── mode-resolver.ts
│   └── hooks/
│       ├── use-mcp-tokens.ts
│       ├── use-org-members.ts
│       └── use-invitations.ts
├── middleware.ts                         # Next.js middleware: redirect anon → /login
└── components/
    ├── org-switcher.tsx
    ├── mode-toggle.tsx                   # replaced: read-only badge
    └── settings/
        ├── profile-form.tsx
        ├── org-form.tsx
        ├── members-table.tsx
        ├── role-select.tsx
        ├── invite-form.tsx
        ├── invitations-table.tsx
        └── mcp-tokens-table.tsx
```

### 4.2 Mode resolver

```ts
// apps/web/src/lib/org/mode-resolver.ts
export type Mode = 'lawyer' | 'citizen';
const LAWYER_MODE_ROLES = new Set<Role>(['owner', 'admin', 'lawyer', 'paralegal']);
const CITIZEN_MODE_ROLES = new Set<Role>(['citizen', 'viewer']);

export function resolveMode(role: Role): Mode {
  if (LAWYER_MODE_ROLES.has(role)) return 'lawyer';
  if (CITIZEN_MODE_ROLES.has(role)) return 'citizen';
  return 'citizen';
}
```

The server is authoritative: the JWT's `orgRole` claim carries the role; the client mirrors it.

### 4.3 Auth context

```ts
export interface AuthContextValue {
  user: { id: string; email: string; fullName: string | null; defaultRole: Role };
  memberships: Array<{ orgId: string; orgName: string; orgSlug: string; role: Role }>;
  activeOrgId: string | null;
  activeRole: Role;
  activeMode: Mode;
  switchOrg(orgId: string | null): Promise<void>;
  signOut(): Promise<void>;
  status: 'loading' | 'authenticated' | 'anonymous';
}
```

### 4.4 Lawyer mode UI capabilities

| Capability | Component | Change |
|---|---|---|
| Edit extracted facts | `extracted-facts-panel.tsx` | Edit button visible when `activeMode === 'lawyer'` |
| Override legal domain | `matter-nav.tsx` | Domain dropdown becomes editable |
| Select/disable sources | `retrieval-results-panel.tsx` | Per-source checkbox |
| Choose templates | `draft-tab.tsx` | Template `<Select>` unlocked |
| Edit citations | `components/citations/` | Citation link editable |
| Add review notes | `draft-tab.tsx` | `<ReviewNoteList>` panel |
| Mark document as reviewed | document viewer | `POST /v1/documents/:id/finalize` becomes real (was 501) |
| Generate research memo | precedent page | Unlock in lawyer mode |
| Compare precedents | precedent page | Unlock in lawyer mode |

### 4.5 Citizen mode UI capabilities

| Capability | Component | Change |
|---|---|---|
| Guided intake | `intake-composer.tsx` | Visible by default in citizen mode |
| Answer missing questions | `missing-questions-panel.tsx` | Inline answer form (was placeholder) |
| Upload evidence | `evidence-checklist-panel.tsx` | Upload control always-on |
| Generate draft | `draft-tab.tsx` | Generate button always present |
| Export draft | document viewer | Export button; respects `minimizeForExport` |
| See warnings | `<HighRiskWarning />` + `<UnsupportedClaimsWarning />` | Always visible |

### 4.6 Mode gating is server-side, not client-side

The UI hides controls the user cannot use, but the API rejects the call with 403 if the active role does not have the permission. Both layers consult the same `roleAtLeast` and `hasPermission` primitives from `@hukukos/auth`.

### 4.7 Per-organization MCP tokens

- `mcp_tokens.organization_id` is nullable. Rows with `NULL` are personal tokens.
- New routes are org-scoped (see §3.7).
- The MCP server's `verifyMcpToken` lookup checks `organization_id` matches the request's `x-organization-id` (or `NULL` for personal scope).
- The web Settings → MCP Tokens page is the management surface.

---

## 5. Testing Strategy

### 5.1 Unit tests (Vitest, in-package)

| Suite | Min tests |
|---|---|
| `@hukukos/auth` rbac + role-order | 20 |
| `@hukukos/auth` LocalPasswordProvider | 12 |
| `@hukukos/auth` JWT (claims, verify) | 6 |
| `@hukukos/database` org/member/invitation repos | 18 |
| `apps/api` middleware | 12 |
| **Subtotal** | **68** |

### 5.2 Integration tests (Vitest + Fastify + real Postgres)

| File | Min tests |
|---|---|
| `auth.test.ts` | 15 |
| `orgs.test.ts` | 14 |
| `members.test.ts` | 10 |
| `invitations.test.ts` | 8 |
| `matters-scope.test.ts` | 12 |
| `mcp-tokens.test.ts` | 10 |
| `middleware.test.ts` | 8 |
| `mode.test.ts` | 8 |
| **Subtotal** | **85** |

### 5.3 UI tests (Vitest + RTL + jsdom)

| Suite | Min tests |
|---|---|
| `auth-context.test.tsx` | 6 |
| `org-switcher.test.tsx` | 4 |
| `settings/profile.test.tsx` | 4 |
| `settings/organization.test.tsx` | 4 |
| `settings/team.test.tsx` | 5 |
| `settings/mcp-tokens.test.tsx` | 5 |
| `mode-gating.test.tsx` | 6 |
| `matters-acl.test.tsx` | 4 |
| **Subtotal** | **38** |

**Grand total: 191 tests minimum.** If implementation needs more for honest coverage, we add them.

### 5.4 Critical scenarios (each gets its own `it`)

1. Cross-tenant isolation: `lawyer` in org A cannot `GET /v1/orgs/:orgBId/members` → 403.
2. Cross-tenant matter access: `lawyer` in org A cannot `GET /v1/matters/:id` for a matter in org B → **404 (not 403)** to avoid existence leak.
3. Mode-bound capability: a `citizen` POSTing `finalize: true` on a document gets 403; same user with role=`lawyer` in another org succeeds.
4. Org-scoped MCP token isolation: a token issued for org A cannot be used to call `GET /v1/orgs/:orgBId/members` → 403.
5. Refresh token reuse: an already-rotated refresh token is rejected on second use; the user's remaining sessions are revoked.
6. Role demotion: a user who was `owner` and is demoted to `lawyer` can no longer call `POST /v1/orgs/:id/members`; the demotion itself is allowed because the demoter is still `owner` at the time of the call.
7. Last-owner protection: demoting the only `owner` of an org returns 409 `LAST_OWNER`.
8. Mode is server-authoritative: a request with `x-organization-id: <org>` but a JWT whose `org` claim is a different org is rejected as 403.
9. Personal scope: a user with no active org can still create and use a personal MCP token (existing behavior).
10. Cookie security: the `hukukos_rt` cookie is HttpOnly and is never accessible from JavaScript.

### 5.5 Validation gate (run before each PR)

```bash
pnpm --filter @hukukos/auth typecheck
pnpm --filter @hukukos/auth test
pnpm --filter @hukukos/database typecheck
pnpm --filter @hukukos/database test
pnpm --filter @hukukos/api typecheck
pnpm --filter @hukukos/api test
pnpm --filter @hukukos/web typecheck
pnpm --filter @hukukos/web test
pnpm typecheck
pnpm lint
```

CI must be green. Local Docker Postgres must be running for the integration tests (`pnpm docker:up`).

---

## 6. PR Slicing and Rollout

### PR1 — `feat(auth): 6-role RBAC, AuthProvider, real password login`

**Dependency note:** this PR references the `auth.login` rate-limit config from safety-guardrails §7.1. If safety-guardrails PR5 has not landed, PR1 must inline the rate-limit config (5/min/ip is a safe default) and the safety-guardrails PR5 lands later and merges the config. The CI gate runs `pnpm typecheck` and `pnpm lint` and the auth integration tests; rate-limit integration tests are gated behind `ENABLE_RATE_LIMIT_TESTS=1`.

- Migration `0002_roles_v2.sql`.
- `packages/auth` rbac, role-order, provider interface, LocalPasswordProvider, updated JWT claims.
- `apps/api/src/routes/auth.ts` (new) and `apps/api/src/middleware/auth.ts` (replaced).
- Test files: `auth.test.ts`, `middleware.test.ts`, plus auth unit tests.
- ~50+ tests.
- Atomic commit: `feat(auth): 6-role RBAC, AuthProvider, real password login`.

### PR2 — `feat(api): orgs, memberships, invitations, role management`

- `packages/database/src/repositories/organizations.ts` (new).
- `apps/api/src/routes/{orgs,members,invitations}.ts` (new).
- `apps/api/src/services/last-owner.ts` (new).
- Wire in `app.ts`; audit hooks; tests.
- ~32+ tests.
- Atomic commit: `feat(api): orgs, memberships, invitations, role management`.

### PR3 — `feat(api): org-scoped MCP tokens, mode-aware access`

- `apps/api/src/routes/mcp-tokens.ts` (deprecated, 410).
- `apps/api/src/routes/orgs-mcp-tokens.ts` (new).
- `LocalPasswordProvider.mintAccessToken`; `x-organization-id` hardening.
- MCP server `verifyMcpToken` matches `organization_id`.
- Tests: `mcp-tokens.test.ts` (rewritten), `mode.test.ts` (new).
- ~18+ tests.
- Atomic commit: `feat(api): org-scoped MCP tokens, mode-aware access`.

### PR4 — `feat(web): auth context, org switcher, settings pages`

- `apps/web/src/lib/auth/*` (new).
- `apps/web/src/lib/org/*` (new).
- `apps/web/src/components/{org-switcher,mode-toggle,settings}/*` (new + replaced).
- `apps/web/src/app/(app)/settings/{profile,organization,team,invites,mcp-tokens}/page.tsx` (new).
- `apps/web/src/middleware.ts` (new, Next.js).
- `apps/web/src/app/{login,register}/page.tsx` (new).
- `apps/web/src/lib/api/client.ts`: access-token refresh on 401.
- Tests: ~38+ UI tests.
- Atomic commit: `feat(web): auth context, org switcher, settings pages`.

### PR5 — `feat(web): lawyer/citizen mode UI capabilities`

- All capability-table changes from §4.4 and §4.5.
- `mode-gating.test.tsx` (new).
- ~6+ tests, but the visible change is large (touches many components).
- Atomic commit: `feat(web): lawyer/citizen mode UI capabilities`.

### PR6 — `chore: supersede safety-guardrails RBAC redesign, mark spec obsolete`

- Move `docs/superpowers/specs/2026-06-08-hukukos-safety-guardrails-design.md` → `docs/superpowers/specs/superseded/`.
- Add a "Superseded by" banner pointing to this design.
- Update README "Layering" diagram if it referenced 4 roles.
- Add a CHANGELOG note.
- Atomic commit: `chore(docs): supersede safety-guardrails RBAC redesign`.

### Rollout summary

| PR | Independent value | Migrations | Risk |
|---|---|---|---|
| PR1 | Real auth works; tests use real JWT | `0002_roles_v2.sql` | Medium (enum migration; staging must run before prod) |
| PR2 | Orgs, members, invites work end-to-end | None | Low |
| PR3 | Org-scoped MCP tokens; mode-bound access | None (additive column) | Low |
| PR4 | Web app uses the new system | None | Medium (touches many components) |
| PR5 | Lawyer/citizen mode UI | None | Low |
| PR6 | Documentation | None | None |

Each PR is revertible. The migration in PR1 is forward-only but additive; a rollback is a one-line `ALTER TYPE` if needed.

---

## 7. Open Risks and Follow-ups

- The PG enum swap is a one-way door in production. We mitigate by keeping the value mapping clean and the migration additive.
- The `system` role value in the old `user_role` enum collapses to `citizen` in v1. A follow-up spec can reintroduce a `system` value in the new enum if internal worker actors ever need a distinct role.
- The HttpOnly cookie requires `SameSite=Lax`; if a future customer needs cross-site SSO, the cookie strategy will need to be revisited.
- Per-matter ACL is deferred; if a real customer needs it, the matter schema gains a `visibility` enum and the `legalMatters` list query gains a per-row filter.
- The "lawyer must override" path means a citizen-role user cannot finalize high-risk documents; the safety-guardrails spec's policy logic is reused unchanged.
- The MCP server is updated to verify `organization_id`; the worker is not in scope for this work and will be updated in a follow-up.

---

## 8. Validation and Done Criteria

- [x] All 6 sections approved.
- [x] Migration is forward-only and additive.
- [x] Test plan reaches 191 tests across unit, integration, and UI.
- [x] Every critical scenario from §5.4 has a dedicated `it` block.
- [x] Each PR is independently mergeable.
- [x] The safety-guardrails RBAC redesign is explicitly superseded.

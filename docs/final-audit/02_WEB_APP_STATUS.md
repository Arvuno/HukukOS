# Web App Status

## What is implemented

- The web app is a Next.js 15 App Router application with typed API client code, tests, and a structured route tree under `apps/web/src/app`.
- Product surfaces exist for dashboard, matters, source management, settings, login, MCP tokens, and a health route.
- `apps/web/next.config.ts` includes useful default security headers and `output: 'standalone'`.
- `pnpm --filter @hukukos/web test` was included in the global `pnpm test` run and passed as part of the full workspace suite.

## What is partially implemented

- The web role model in `apps/web/src/lib/auth/session.ts` includes `owner`, `admin`, `lawyer`, `paralegal`, `citizen`, and `viewer`, which does not match backend RBAC roles.
- The app appears suitable for internal demo flows, but auth/session integration is not yet aligned with production backend auth.
- The root route redirects to `/pano`, which is fine for an authenticated workspace but suggests the public/marketing and app boundary is still evolving.

## What is missing

- A confirmed end-to-end production auth/session implementation tied to verified backend tokens and roles.
- A verified fix for the standalone build artifact warning.
- Evidence upload and document export UI flows backed by real API behavior.

## Risks

- Role mismatch between frontend and backend can cause authorization drift or incorrect UI gating.
- The build warning from `next build` affects confidence in the Docker standalone image.
- The app can present product affordances for flows that the backend only partially supports.

## Recommended next actions

- Align frontend session roles with `@hukukos/auth` or move both to a shared canonical role definition.
- Resolve the Next standalone trace copy warning and re-run production Docker build validation.
- Audit each visible web flow against a real backend completion path, especially sources, documents, and evidence.

## Files inspected

- `apps/web/package.json`
- `apps/web/next.config.ts`
- `apps/web/src/app/layout.tsx`
- `apps/web/src/app/page.tsx`
- `apps/web/src/app/health/route.ts`
- `apps/web/src/lib/api/client.ts`
- `apps/web/src/lib/auth/session.ts`
- `apps/web/src/app/(app)/pano/page.tsx`
- `apps/web/src/app/(app)/isler/page.tsx`
- `apps/web/src/app/(app)/kaynak-yonetimi/page.tsx`
- `apps/web/src/app/(app)/api-anahtarlari/page.tsx`
- `apps/web/src/app/(marketing)/page.tsx`

## Commands run

- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`
- `find apps/web/src/app -maxdepth 3 -type f | sort`

## Evidence

- `apps/web/package.json` shows active scripts for build, lint, test, and typecheck.
- `apps/web/next.config.ts` enables `output: 'standalone'`.
- `pnpm lint` reported `✔ No ESLint warnings or errors` for `apps/web`.
- `pnpm build` emitted:
  - `Failed to copy traced files`
  - `ENOENT: no such file or directory, copyfile ... page_client-reference-manifest.js`
- `apps/web/src/lib/auth/session.ts` defines a broader role set than backend RBAC.


# ADR-0001: HukukOS Monorepo Architecture

- **Status:** Accepted
- **Date:** 2026-06-03
- **Context:** Initial bootstrap of the HukukOS platform.

## Context

HukukOS needs to ship three deployable artifacts (web, API, worker) and a
large set of shared domain code (legal sources, RAG, templates,
document generation, MCP, agent engine). The team must be able to:

- Iterate on individual packages without rebuilding the world.
- Add new legal sources without touching the UI.
- Add new legal domains (e.g. a "vergi" or "idare" domain) without
  rippling changes through the codebase.
- Run a single end-to-end test that crosses package boundaries.

A naive setup — three separate repos or a single `package.json` —
cannot deliver these properties.

## Decision

We adopt a **pnpm + Turborepo monorepo** with the following constraints:

1. **One workspace, three apps, fourteen packages.** Layout under
   `apps/*` and `packages/*` with `pnpm-workspace.yaml`.
2. **TypeScript strict everywhere.** `tsconfig.base.json` enables every
   strict flag; every package and app extends one of the three presets
   in `packages/config/tsconfig/{base,lib,app,react}.json`.
3. **Domain is in packages, not apps.** Legal logic lives in
   `packages/legal-*`, `packages/rag`, `packages/agent-engine`,
   `packages/document-generator`, `packages/templates`. The web app is a
   thin client.
4. **Adapters for everything external.** LLM providers, vector stores,
   legal sources, mail, and storage are wrapped by interface-driven
   adapters in their respective package.
5. **Provider pluggability over depth.** The default LLM is a
   deterministic `StubLlmProvider`; the default vector store is
   in-memory; the default legal source is a `FixtureAdapter`. Every
   adapter has a real-world counterpart (Anthropic, pgvector, mevzuat.gov.tr)
   that is added in a follow-up.
6. **Tests live with code.** Vitest is the runner. Each package has its
   own `*.test.ts` files. No separate test workspace.
7. **Tooling is pinned but not too tight.** ESLint 9, TypeScript 5.7,
   Prettier 3, Turborepo 2. pnpm 11 for the workspace.

## Consequences

### Positive

- New packages can be added without ceremony.
- Package-level caching in Turborepo keeps CI fast.
- Strict TS catches a class of errors at the type layer.
- The web app stays small, which keeps the legal logic testable in
  isolation.

### Negative / risks

- Strict TS + `noUncheckedIndexedAccess` raises the bar for new
  contributors. Documented in the README.
- A single monorepo means a single CI matrix. We mitigate with Turborepo
  task-level caching.
- Default in-memory vector store and stub LLM will silently degrade
  retrieval quality. The container's env file flags this clearly.

### Out of scope for this ADR

- Production deploy topology (covered in `architecture/overview.md`).
- LLM provider choice (covered in a future ADR).
- Search engine choice (covered in a future ADR).
- Auth provider / session strategy (covered in a future ADR).

## Alternatives considered

- **N x polyrepo.** Rejected: cross-package changes would be painful and
  the team is small.
- **Nx.** Rejected: Turborepo is simpler and integrates with the rest of
  the toolchain with less ceremony. Nx is a fine choice; we may revisit
  if Turborepo's caching or task graph becomes a bottleneck.
- **Yarn workspaces.** Rejected: pnpm has better isolation and a
  faster cold install.
- **Bun workspaces.** Rejected: production deployment is Node 20+; we
  don't want a runtime split between dev and prod.

## References

- `docs/architecture/overview.md`
- `README.md`
- `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`

/**
 * Schema barrel.
 *
 * Re-exports every table, enum, and inferred type so the application
 * layer can import them from `@hukukos/database/schema`. Foreign-key
 * ordering matters: tables that reference each other must appear in
 * dependency order so the generated migrations and the runtime
 * constraint checks both work.
 *
 * Dependency order:
 *   1. enums (no deps)
 *   2. users (no deps)
 *   3. organizations → users
 *   4. legal_matters, legal_matter_events, legal_facts, legal_evidence
 *      → users + organizations
 *   5. legal_sources, legal_source_documents, legal_source_chunks,
 *      legal_precedents (no FK into app tables)
 *   6. generated_documents, document_versions → legal_matters + users
 *   7. retrieval_runs, retrieval_results, agent_runs, agent_steps
 *      → legal_matters + users
 *   8. mcp_tokens, provider_credentials, audit_logs → users (+ orgs)
 *   9. precedent_feedback, matter_precedents → legal_matters + users
 *      (exported after legal_matters and users)
 */

export * from './enums.js';
export * from './users.js';
export * from './organizations.js';
export * from './legal_matters.js';
export * from './legal_sources.js';
export * from './documents.js';
export * from './agent.js';
export * from './precedent-feedback.js';
export * from './matter-precedents.js';

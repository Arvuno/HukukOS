/**
 * Database-level enums shared across the HukukOS schema.
 *
 * These names are stable identifiers — they are referenced by the
 * migration history and by application code. Do not rename a value
 * without a follow-up migration that drops the old enum and recreates
 * it. To add a value, write a new migration that runs
 * `ALTER TYPE ... ADD VALUE`.
 */

import { pgEnum } from 'drizzle-orm/pg-core';

/** Jurisdiction of a legal matter (ISO 3166-1 alpha-2). */
export const jurisdictionEnum = pgEnum('jurisdiction', ['TR', 'EU', 'INTL']);

/**
 * Coarse legal domain. Mirrors `KNOWN_LEGAL_DOMAINS` in
 * `@hukukos/legal-dsl` but kept as a database enum so the column is
 * constrained at the storage layer.
 */
export const legalDomainEnum = pgEnum('legal_domain', [
  'consumer_law',
  'kvkk_data_protection',
  'commercial_electronic_communication',
  'landlord_tenant',
  'labor_law',
  'administrative_complaint',
  'criminal_complaint',
  'banking_complaint',
  'general_petition',
  'family_law',
  'inheritance_law',
  'tax_law',
  'traffic_administrative',
  'intellectual_property',
  'cybercrime',
  'other',
]);

/** Workflow type for a matter — the kind of artifact being produced. */
export const workflowTypeEnum = pgEnum('workflow_type', [
  'cimer_complaint',
  'kvkk_application',
  'consumer_arbitration_application',
  'bank_complaint',
  'cease_and_desist_notice',
  'prosecutor_complaint',
  'administrative_objection',
  'court_petition_draft',
  'uyap_ready_draft',
  'btk_iys_complaint',
  'trade_ministry_complaint',
  'employment_complaint',
  'rental_dispute_notice',
  'unspecified',
  'other',
]);

/** Lifecycle state of a legal matter. */
export const workflowStateEnum = pgEnum('workflow_state', [
  'draft_intake',
  'awaiting_clarification',
  'classifying',
  'classified',
  'gathering_sources',
  'drafting',
  'awaiting_lawyer_review',
  'ready_for_dispatch',
  'dispatched',
  'closed_success',
  'closed_failure',
  'closed_abandoned',
]);

/** Status of a generated document. Always starts as `draft`. */
export const documentStatusEnum = pgEnum('document_status', [
  'draft',
  'under_review',
  'finalized',
  'archived',
  'failed',
]);

/** Type of a generated document. */
export const documentTypeEnum = pgEnum('document_type', [
  'cimer_complaint',
  'kvkk_application',
  'consumer_arbitration_application',
  'court_petition',
  'cease_and_desist_notice',
  'bank_complaint',
  'intake_summary',
  'evidence_index',
  'source_digest',
  'other',
]);

/** Type of a legal source. */
export const sourceTypeEnum = pgEnum('source_type', [
  'statute',
  'regulation',
  'case_law',
  'precedent',
  'official_guidance',
  'secondary_doctrine',
  'other',
]);

/** Status of a retrieval run. */
export const retrievalStatusEnum = pgEnum('retrieval_status', [
  'pending',
  'running',
  'succeeded',
  'failed',
  'empty',
]);

/** Status of an agent run. */
export const agentRunStatusEnum = pgEnum('agent_run_status', [
  'pending',
  'running',
  'succeeded',
  'failed',
  'refused',
]);

/** Kind of step inside an agent run. */
export const agentStepKindEnum = pgEnum('agent_step_kind', [
  'plan',
  'retrieve',
  'reason',
  'tool_call',
  'tool_result',
  'draft',
  'validate',
  'refuse',
  'finalize',
]);

/** Role of an organization member. */
export const orgRoleEnum = pgEnum('org_role', ['owner', 'admin', 'lawyer', 'paralegal', 'member']);

/** A user role. Mirrors `core/types` but persisted. */
export const userRoleEnum = pgEnum('user_role', ['user', 'lawyer', 'admin', 'system']);

/** Provider identifier for LLM/legal-source provider credentials. */
export const providerEnum = pgEnum('provider', [
  'anthropic',
  'openai',
  'google',
  'mevzuat',
  'yargitay',
  'danistay',
  'aym',
  'resmi_gazete',
  'kvkk',
  'other',
]);

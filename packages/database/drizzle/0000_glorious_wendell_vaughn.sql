CREATE TYPE "public"."agent_run_status" AS ENUM('pending', 'running', 'succeeded', 'failed', 'refused');--> statement-breakpoint
CREATE TYPE "public"."agent_step_kind" AS ENUM('plan', 'retrieve', 'reason', 'tool_call', 'tool_result', 'draft', 'validate', 'refuse', 'finalize');--> statement-breakpoint
CREATE TYPE "public"."document_status" AS ENUM('draft', 'under_review', 'finalized', 'archived', 'failed');--> statement-breakpoint
CREATE TYPE "public"."document_type" AS ENUM('cimer_complaint', 'kvkk_application', 'consumer_arbitration_application', 'court_petition', 'cease_and_desist_notice', 'bank_complaint', 'intake_summary', 'evidence_index', 'source_digest', 'other');--> statement-breakpoint
CREATE TYPE "public"."jurisdiction" AS ENUM('TR', 'EU', 'INTL');--> statement-breakpoint
CREATE TYPE "public"."legal_domain" AS ENUM('consumer_law', 'kvkk_data_protection', 'commercial_electronic_communication', 'landlord_tenant', 'labor_law', 'administrative_complaint', 'criminal_complaint', 'banking_complaint', 'general_petition', 'family_law', 'inheritance_law', 'tax_law', 'traffic_administrative', 'intellectual_property', 'cybercrime', 'other');--> statement-breakpoint
CREATE TYPE "public"."org_role" AS ENUM('owner', 'admin', 'lawyer', 'paralegal', 'member');--> statement-breakpoint
CREATE TYPE "public"."provider" AS ENUM('anthropic', 'openai', 'google', 'mevzuat', 'yargitay', 'danistay', 'aym', 'resmi_gazete', 'kvkk', 'other');--> statement-breakpoint
CREATE TYPE "public"."retrieval_status" AS ENUM('pending', 'running', 'succeeded', 'failed', 'empty');--> statement-breakpoint
CREATE TYPE "public"."source_type" AS ENUM('statute', 'regulation', 'case_law', 'precedent', 'official_guidance', 'secondary_doctrine', 'other');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('user', 'lawyer', 'admin', 'system');--> statement-breakpoint
CREATE TYPE "public"."workflow_state" AS ENUM('draft_intake', 'awaiting_clarification', 'classifying', 'classified', 'gathering_sources', 'drafting', 'awaiting_lawyer_review', 'ready_for_dispatch', 'dispatched', 'closed_success', 'closed_failure', 'closed_abandoned');--> statement-breakpoint
CREATE TYPE "public"."workflow_type" AS ENUM('cimer_complaint', 'kvkk_application', 'consumer_arbitration_application', 'bank_complaint', 'cease_and_desist_notice', 'prosecutor_complaint', 'administrative_objection', 'court_petition_draft', 'uyap_ready_draft', 'btk_iys_complaint', 'trade_ministry_complaint', 'employment_complaint', 'rental_dispute_notice', 'unspecified', 'other');--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_user_id" uuid,
	"actor_organization_id" uuid,
	"action" varchar(128) NOT NULL,
	"resource_kind" varchar(64),
	"resource_id" varchar(64),
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"ip_address" "inet",
	"user_agent" text,
	"request_id" varchar(64)
);
--> statement-breakpoint
CREATE TABLE "mcp_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"label" varchar(200),
	"allowed_tools" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"expires_at" timestamp with time zone,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provider_credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid,
	"provider" "provider" NOT NULL,
	"label" varchar(200),
	"external_account_id" varchar(200),
	"secret_ciphertext" text NOT NULL,
	"secret_nonce" text NOT NULL,
	"secret_auth_tag" text NOT NULL,
	"is_placeholder" boolean DEFAULT false NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(320) NOT NULL,
	"password_hash" text NOT NULL,
	"full_name" varchar(200),
	"role" "user_role" DEFAULT 'user' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organization_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "org_role" DEFAULT 'member' NOT NULL,
	"bar_number" varchar(64),
	"invited_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accepted_at" timestamp with time zone,
	"removed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(64) NOT NULL,
	"name" varchar(200) NOT NULL,
	"description" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"matter_id" uuid NOT NULL,
	"dsl_id" varchar(64) NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text,
	"storage_key" text,
	"mime_type" varchar(200),
	"checksum" varchar(64),
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_facts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"matter_id" uuid NOT NULL,
	"dsl_id" varchar(64) NOT NULL,
	"summary" text NOT NULL,
	"narrative" text,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"occurred_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_matter_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"matter_id" uuid NOT NULL,
	"event_type" varchar(64) NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"actor_user_id" uuid,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_matters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(200) NOT NULL,
	"jurisdiction" "jurisdiction" DEFAULT 'TR' NOT NULL,
	"domain" "legal_domain" DEFAULT 'other' NOT NULL,
	"workflow_type" "workflow_type" DEFAULT 'unspecified' NOT NULL,
	"status" "workflow_state" DEFAULT 'draft_intake' NOT NULL,
	"structured_dsl_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"dsl_schema_version" varchar(16) DEFAULT '1.0' NOT NULL,
	"created_by" uuid NOT NULL,
	"organization_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_precedents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"court" varchar(200) NOT NULL,
	"decision_number" varchar(64) NOT NULL,
	"decision_date" timestamp with time zone NOT NULL,
	"case_number" varchar(64),
	"title" varchar(400) NOT NULL,
	"summary" text,
	"full_text" text,
	"canonical_url" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_source_chunks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"chunk_index" integer NOT NULL,
	"chunk_text" text NOT NULL,
	"heading_path" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"article_number" varchar(32),
	"embedding" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_source_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" uuid NOT NULL,
	"source_type" varchar(64) NOT NULL,
	"title" varchar(400) NOT NULL,
	"canonical_url" text,
	"official_identifier" varchar(200),
	"published_at" timestamp with time zone,
	"effective_from" timestamp with time zone,
	"effective_to" timestamp with time zone,
	"checksum" varchar(64),
	"raw_text" text,
	"normalized_text" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(128) NOT NULL,
	"name" varchar(200) NOT NULL,
	"source_type" "source_type" NOT NULL,
	"authority" varchar(200),
	"canonical_url" text,
	"description" text,
	"is_active" varchar(8) DEFAULT 'true' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"version_number" varchar(16) NOT NULL,
	"label" varchar(200),
	"body_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"plain_text" text,
	"change_summary" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generated_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"matter_id" uuid NOT NULL,
	"document_type" "document_type" NOT NULL,
	"title" varchar(200) NOT NULL,
	"status" "document_status" DEFAULT 'draft' NOT NULL,
	"generated_from_sources_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"generated_from_evidence_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"body_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"plain_text" text,
	"docx_file_key" text,
	"pdf_file_key" text,
	"current_version_id" uuid,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"matter_id" uuid,
	"triggered_by" uuid,
	"source" varchar(16) DEFAULT 'api' NOT NULL,
	"input" text NOT NULL,
	"status" "agent_run_status" DEFAULT 'pending' NOT NULL,
	"output" text,
	"is_draft" varchar(8) DEFAULT 'true' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"duration_ms" integer,
	"error_message" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"step_number" integer NOT NULL,
	"kind" "agent_step_kind" NOT NULL,
	"input" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"output" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"notes" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"duration_ms" integer
);
--> statement-breakpoint
CREATE TABLE "retrieval_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"rank" integer NOT NULL,
	"hit_type" varchar(16) NOT NULL,
	"chunk_id" uuid,
	"precedent_id" uuid,
	"score" real DEFAULT 0 NOT NULL,
	"lexical_score" real,
	"semantic_score" real,
	"snippet" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "retrieval_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"matter_id" uuid,
	"agent_step_id" uuid,
	"query" text NOT NULL,
	"strategy" varchar(32) DEFAULT 'hybrid' NOT NULL,
	"status" "retrieval_status" DEFAULT 'pending' NOT NULL,
	"result_count" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"duration_ms" integer,
	"error_message" text
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mcp_tokens" ADD CONSTRAINT "mcp_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_credentials" ADD CONSTRAINT "provider_credentials_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_evidence" ADD CONSTRAINT "legal_evidence_matter_id_legal_matters_id_fk" FOREIGN KEY ("matter_id") REFERENCES "public"."legal_matters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_facts" ADD CONSTRAINT "legal_facts_matter_id_legal_matters_id_fk" FOREIGN KEY ("matter_id") REFERENCES "public"."legal_matters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_matter_events" ADD CONSTRAINT "legal_matter_events_matter_id_legal_matters_id_fk" FOREIGN KEY ("matter_id") REFERENCES "public"."legal_matters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_matter_events" ADD CONSTRAINT "legal_matter_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_matters" ADD CONSTRAINT "legal_matters_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_matters" ADD CONSTRAINT "legal_matters_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_source_chunks" ADD CONSTRAINT "legal_source_chunks_document_id_legal_source_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."legal_source_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_source_documents" ADD CONSTRAINT "legal_source_documents_source_id_legal_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."legal_sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_versions" ADD CONSTRAINT "document_versions_document_id_generated_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."generated_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_versions" ADD CONSTRAINT "document_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_documents" ADD CONSTRAINT "generated_documents_matter_id_legal_matters_id_fk" FOREIGN KEY ("matter_id") REFERENCES "public"."legal_matters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_documents" ADD CONSTRAINT "generated_documents_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_matter_id_legal_matters_id_fk" FOREIGN KEY ("matter_id") REFERENCES "public"."legal_matters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_triggered_by_users_id_fk" FOREIGN KEY ("triggered_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_steps" ADD CONSTRAINT "agent_steps_run_id_agent_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."agent_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retrieval_results" ADD CONSTRAINT "retrieval_results_run_id_retrieval_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."retrieval_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retrieval_runs" ADD CONSTRAINT "retrieval_runs_matter_id_legal_matters_id_fk" FOREIGN KEY ("matter_id") REFERENCES "public"."legal_matters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_logs_actor_idx" ON "audit_logs" USING btree ("actor_user_id");--> statement-breakpoint
CREATE INDEX "audit_logs_org_idx" ON "audit_logs" USING btree ("actor_organization_id");--> statement-breakpoint
CREATE INDEX "audit_logs_action_idx" ON "audit_logs" USING btree ("action");--> statement-breakpoint
CREATE INDEX "audit_logs_resource_idx" ON "audit_logs" USING btree ("resource_kind","resource_id");--> statement-breakpoint
CREATE INDEX "audit_logs_occurred_idx" ON "audit_logs" USING btree ("occurred_at");--> statement-breakpoint
CREATE UNIQUE INDEX "mcp_tokens_token_hash_unique" ON "mcp_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "mcp_tokens_user_idx" ON "mcp_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "provider_credentials_provider_idx" ON "provider_credentials" USING btree ("provider");--> statement-breakpoint
CREATE INDEX "provider_credentials_org_idx" ON "provider_credentials" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "provider_credentials_active_unique" ON "provider_credentials" USING btree ("provider","organization_id","label") WHERE "provider_credentials"."revoked_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "refresh_tokens_token_hash_unique" ON "refresh_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "refresh_tokens_user_idx" ON "refresh_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "refresh_tokens_expires_idx" ON "refresh_tokens" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");--> statement-breakpoint
CREATE UNIQUE INDEX "organization_members_org_user_unique" ON "organization_members" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE INDEX "organization_members_user_idx" ON "organization_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "organization_members_org_role_idx" ON "organization_members" USING btree ("organization_id","role");--> statement-breakpoint
CREATE UNIQUE INDEX "organizations_slug_unique" ON "organizations" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "legal_evidence_matter_dsl_unique" ON "legal_evidence" USING btree ("matter_id","dsl_id");--> statement-breakpoint
CREATE INDEX "legal_evidence_matter_idx" ON "legal_evidence" USING btree ("matter_id");--> statement-breakpoint
CREATE INDEX "legal_evidence_checksum_idx" ON "legal_evidence" USING btree ("checksum");--> statement-breakpoint
CREATE UNIQUE INDEX "legal_facts_matter_dsl_unique" ON "legal_facts" USING btree ("matter_id","dsl_id");--> statement-breakpoint
CREATE INDEX "legal_facts_matter_idx" ON "legal_facts" USING btree ("matter_id");--> statement-breakpoint
CREATE INDEX "legal_matter_events_matter_idx" ON "legal_matter_events" USING btree ("matter_id");--> statement-breakpoint
CREATE INDEX "legal_matter_events_type_idx" ON "legal_matter_events" USING btree ("event_type");--> statement-breakpoint
CREATE INDEX "legal_matter_events_occurred_idx" ON "legal_matter_events" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "legal_matters_created_by_idx" ON "legal_matters" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "legal_matters_org_idx" ON "legal_matters" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "legal_matters_status_idx" ON "legal_matters" USING btree ("status");--> statement-breakpoint
CREATE INDEX "legal_matters_domain_idx" ON "legal_matters" USING btree ("domain");--> statement-breakpoint
CREATE INDEX "legal_matters_workflow_idx" ON "legal_matters" USING btree ("workflow_type");--> statement-breakpoint
CREATE INDEX "legal_matters_created_at_idx" ON "legal_matters" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "legal_precedents_court_decision_unique" ON "legal_precedents" USING btree ("court","decision_number");--> statement-breakpoint
CREATE INDEX "legal_precedents_decision_date_idx" ON "legal_precedents" USING btree ("decision_date");--> statement-breakpoint
CREATE UNIQUE INDEX "legal_source_chunks_doc_idx_unique" ON "legal_source_chunks" USING btree ("document_id","chunk_index");--> statement-breakpoint
CREATE INDEX "legal_source_chunks_doc_idx" ON "legal_source_chunks" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX "legal_source_chunks_article_idx" ON "legal_source_chunks" USING btree ("article_number");--> statement-breakpoint
CREATE INDEX "legal_source_documents_source_idx" ON "legal_source_documents" USING btree ("source_id");--> statement-breakpoint
CREATE INDEX "legal_source_documents_official_id_idx" ON "legal_source_documents" USING btree ("official_identifier");--> statement-breakpoint
CREATE INDEX "legal_source_documents_checksum_idx" ON "legal_source_documents" USING btree ("checksum");--> statement-breakpoint
CREATE INDEX "legal_source_documents_published_idx" ON "legal_source_documents" USING btree ("published_at");--> statement-breakpoint
CREATE UNIQUE INDEX "legal_sources_code_unique" ON "legal_sources" USING btree ("code");--> statement-breakpoint
CREATE INDEX "legal_sources_type_idx" ON "legal_sources" USING btree ("source_type");--> statement-breakpoint
CREATE UNIQUE INDEX "document_versions_doc_version_unique" ON "document_versions" USING btree ("document_id","version_number");--> statement-breakpoint
CREATE INDEX "document_versions_document_idx" ON "document_versions" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX "generated_documents_matter_idx" ON "generated_documents" USING btree ("matter_id");--> statement-breakpoint
CREATE INDEX "generated_documents_type_idx" ON "generated_documents" USING btree ("document_type");--> statement-breakpoint
CREATE INDEX "generated_documents_status_idx" ON "generated_documents" USING btree ("status");--> statement-breakpoint
CREATE INDEX "generated_documents_created_by_idx" ON "generated_documents" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "agent_runs_matter_idx" ON "agent_runs" USING btree ("matter_id");--> statement-breakpoint
CREATE INDEX "agent_runs_status_idx" ON "agent_runs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "agent_runs_source_idx" ON "agent_runs" USING btree ("source");--> statement-breakpoint
CREATE INDEX "agent_runs_started_idx" ON "agent_runs" USING btree ("started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "agent_steps_run_step_unique" ON "agent_steps" USING btree ("run_id","step_number");--> statement-breakpoint
CREATE INDEX "agent_steps_run_idx" ON "agent_steps" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "agent_steps_kind_idx" ON "agent_steps" USING btree ("kind");--> statement-breakpoint
CREATE UNIQUE INDEX "retrieval_results_run_rank_unique" ON "retrieval_results" USING btree ("run_id","rank");--> statement-breakpoint
CREATE INDEX "retrieval_results_run_idx" ON "retrieval_results" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "retrieval_results_chunk_idx" ON "retrieval_results" USING btree ("chunk_id");--> statement-breakpoint
CREATE INDEX "retrieval_results_precedent_idx" ON "retrieval_results" USING btree ("precedent_id");--> statement-breakpoint
CREATE INDEX "retrieval_runs_matter_idx" ON "retrieval_runs" USING btree ("matter_id");--> statement-breakpoint
CREATE INDEX "retrieval_runs_status_idx" ON "retrieval_runs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "retrieval_runs_started_idx" ON "retrieval_runs" USING btree ("started_at");
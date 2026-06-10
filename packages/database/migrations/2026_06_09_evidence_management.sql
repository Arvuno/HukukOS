-- packages/database/migrations/2026_06_09_evidence_management.sql
-- Evidence-management extension: classification, lifecycle, redaction,
-- sensitivity, malware scan, soft-delete columns on `legal_evidence`,
-- plus two new join/lookup tables (`evidence_fact_links`,
-- `evidence_checklist_status`).
--
-- Conventions:
--   * ADD COLUMN ... DEFAULT backfills existing rows safely.
--   * CHECK constraints are added NOT VALID then VALIDATE so the table
--     is not exclusively locked for the duration of the validation.
--   * Partial indexes on `soft_deleted_at IS NULL` keep the live
--     working set small without sacrificing uniqueness on legacy rows.
--   * `IF NOT EXISTS` / `IF EXISTS` make the migration idempotent on
--     re-run.

-- 1. New columns on legal_evidence
ALTER TABLE legal_evidence
  ADD COLUMN IF NOT EXISTS evidence_type        varchar(64)  NOT NULL DEFAULT 'other',
  ADD COLUMN IF NOT EXISTS occurred_at          timestamptz,
  ADD COLUMN IF NOT EXISTS received_at          timestamptz  NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS status               varchar(16)  NOT NULL DEFAULT 'received',
  ADD COLUMN IF NOT EXISTS redaction_state      varchar(32)  NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS redaction_notes      text,
  ADD COLUMN IF NOT EXISTS sensitivity          varchar(32)  NOT NULL DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS file_size_bytes      integer      NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS original_filename    text,
  ADD COLUMN IF NOT EXISTS storage_bucket       text         NOT NULL DEFAULT 'hukukos-evidence-local',
  ADD COLUMN IF NOT EXISTS malware_scan_status  varchar(16)  NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS malware_scan_at      timestamptz,
  ADD COLUMN IF NOT EXISTS soft_deleted_at      timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at           timestamptz  NOT NULL DEFAULT now();

-- 2. CHECK constraints (additive; NOT VALID then VALIDATE to avoid table lock)
ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_status_chk;
ALTER TABLE legal_evidence
  ADD CONSTRAINT legal_evidence_status_chk
  CHECK (status IN ('missing', 'received', 'weak', 'strong')) NOT VALID;
ALTER TABLE legal_evidence VALIDATE CONSTRAINT legal_evidence_status_chk;

ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_redaction_state_chk;
ALTER TABLE legal_evidence
  ADD CONSTRAINT legal_evidence_redaction_state_chk
  CHECK (redaction_state IN ('none', 'needs_review', 'redacted', 'safe_to_share')) NOT VALID;
ALTER TABLE legal_evidence VALIDATE CONSTRAINT legal_evidence_redaction_state_chk;

ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_sensitivity_chk;
ALTER TABLE legal_evidence
  ADD CONSTRAINT legal_evidence_sensitivity_chk
  CHECK (sensitivity IN ('normal', 'pii', 'financial', 'health')) NOT VALID;
ALTER TABLE legal_evidence VALIDATE CONSTRAINT legal_evidence_sensitivity_chk;

ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_malware_status_chk;
ALTER TABLE legal_evidence
  ADD CONSTRAINT legal_evidence_malware_status_chk
  CHECK (malware_scan_status IN ('pending', 'clean', 'infected', 'error')) NOT VALID;
ALTER TABLE legal_evidence VALIDATE CONSTRAINT legal_evidence_malware_status_chk;

-- 3. Partial indexes on soft-deleted-excluded (and one on occurred_at non-null)
CREATE INDEX IF NOT EXISTS legal_evidence_matter_status_partial_idx
  ON legal_evidence (matter_id, status) WHERE soft_deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS legal_evidence_matter_type_partial_idx
  ON legal_evidence (matter_id, evidence_type) WHERE soft_deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS legal_evidence_matter_received_partial_idx
  ON legal_evidence (matter_id, received_at DESC) WHERE soft_deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS legal_evidence_occurred_partial_idx
  ON legal_evidence (matter_id, occurred_at) WHERE occurred_at IS NOT NULL;

-- 4. evidence_fact_links
CREATE TABLE IF NOT EXISTS evidence_fact_links (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evidence_id uuid NOT NULL REFERENCES legal_evidence(id) ON DELETE CASCADE,
  fact_id     uuid NOT NULL REFERENCES legal_facts(id)   ON DELETE CASCADE,
  matter_id   uuid NOT NULL REFERENCES legal_matters(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (evidence_id, fact_id)
);
CREATE INDEX IF NOT EXISTS evidence_fact_links_matter_idx ON evidence_fact_links (matter_id);
CREATE INDEX IF NOT EXISTS evidence_fact_links_fact_idx   ON evidence_fact_links (fact_id);

-- 5. evidence_checklist_status
CREATE TABLE IF NOT EXISTS evidence_checklist_status (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id           uuid NOT NULL REFERENCES legal_matters(id) ON DELETE CASCADE,
  template_id         varchar(128) NOT NULL,
  evidence_type       varchar(64)  NOT NULL,
  present             boolean      NOT NULL DEFAULT false,
  last_recomputed_at  timestamptz  NOT NULL DEFAULT now(),
  UNIQUE (matter_id, template_id, evidence_type)
);
CREATE INDEX IF NOT EXISTS evidence_checklist_matter_template_idx
  ON evidence_checklist_status (matter_id, template_id);

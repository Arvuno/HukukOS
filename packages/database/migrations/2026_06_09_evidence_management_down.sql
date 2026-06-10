-- packages/database/migrations/2026_06_09_evidence_management_down.sql
-- Roll back the 2026-06-09 evidence-management extension. Symmetric
-- to the up migration: drop the new tables, the new constraints, the
-- new columns, and the new partial indexes.
--
-- WARNING: this is destructive. Run only with operator approval.
-- `IF EXISTS` / `IF EXISTS` keep it idempotent on re-run.

DROP TABLE IF EXISTS evidence_checklist_status;
DROP TABLE IF EXISTS evidence_fact_links;

ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_status_chk;
ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_redaction_state_chk;
ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_sensitivity_chk;
ALTER TABLE legal_evidence
  DROP CONSTRAINT IF EXISTS legal_evidence_malware_status_chk;

ALTER TABLE legal_evidence
  DROP COLUMN IF EXISTS evidence_type,
  DROP COLUMN IF EXISTS occurred_at,
  DROP COLUMN IF EXISTS received_at,
  DROP COLUMN IF EXISTS status,
  DROP COLUMN IF EXISTS redaction_state,
  DROP COLUMN IF EXISTS redaction_notes,
  DROP COLUMN IF EXISTS sensitivity,
  DROP COLUMN IF EXISTS file_size_bytes,
  DROP COLUMN IF EXISTS original_filename,
  DROP COLUMN IF EXISTS storage_bucket,
  DROP COLUMN IF EXISTS malware_scan_status,
  DROP COLUMN IF EXISTS malware_scan_at,
  DROP COLUMN IF EXISTS soft_deleted_at,
  DROP COLUMN IF EXISTS updated_at;

DROP INDEX IF EXISTS legal_evidence_matter_status_partial_idx;
DROP INDEX IF EXISTS legal_evidence_matter_type_partial_idx;
DROP INDEX IF EXISTS legal_evidence_matter_received_partial_idx;
DROP INDEX IF EXISTS legal_evidence_occurred_partial_idx;

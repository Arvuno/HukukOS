// Hand-mirrored from @hukukos/agent-engine (see packages/agent-engine/src/workflows/intake.ts
// and packages/agent-engine/src/workflows/clarify.ts).
//
// The web bundle does NOT import the engine package directly. If the engine changes
// shape, update these types. See the engine-aligned AgentRunT schema in
// apps/web/src/lib/api/schemas/agent-run.ts for the canonical hand-mirror pattern.

export type Confidence = 'low' | 'medium' | 'high';

export interface IntakeFact {
  summary: string;
  agentConfidence?: number;
  source?: 'user' | 'agent' | 'document';
  span?: { start: number; end: number };
}

export type IntakePartyRole =
  | 'plaintiff'
  | 'defendant'
  | 'applicant'
  | 'respondent'
  | 'third_party'
  | 'observer';

export interface IntakeParty {
  name: string;
  role: IntakePartyRole;
  isOurClient?: boolean;
  contact?: string;
}

export type IntakeEvidenceKind = 'document' | 'witness' | 'photo' | 'audio' | 'other';

export interface IntakeEvidence {
  kind: IntakeEvidenceKind;
  description: string;
  ref?: string;
}

export interface IntakeExtraction {
  facts: IntakeFact[];
  parties: IntakeParty[];
  evidence: IntakeEvidence[];
  summary?: string;
}

export interface MissingQuestion {
  prompt: string;
  rationale?: string;
  required?: boolean;
  kind?: string;
  ordinal?: number;
  /** The answer key the UI submits back via PATCH /v1/matters/:id. */
  key?: string;
}

export interface MissingFieldsReport {
  questions: MissingQuestion[];
}

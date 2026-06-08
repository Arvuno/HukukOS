/**
 * Public surface of the bundled agent workflows.
 *
 * Each workflow is a registered `WorkflowDefinition` ready to be loaded
 * into a `WorkflowRegistry`. The bundled set covers the platform's MVP
 * chain:
 *
 *   intake → classify → evidence-checklist → retrieval → petition-draft
 *          → validate → lawyer-review → export
 *
 * Workflows are designed to be composable: each step's `from` references
 * the prior step's id, and `{{steps.<id>}}` placeholders let later steps
 * read prior outputs.
 */
import type { WorkflowDefinition } from '../workflow.js';
import { WorkflowRegistry } from '../workflow.js';
import { IntakeWorkflow } from './intake.js';
import { IssueClassifierWorkflow } from './classify.js';
import { EvidenceChecklistWorkflow } from './evidence-checklist.js';
import { RetrievalWorkflow } from './retrieval.js';
import { PetitionDraftWorkflow } from './petition-draft.js';
import { LegalValidationWorkflow } from './validation.js';
import { LawyerReviewWorkflow } from './lawyer-review.js';
import { ExportWorkflow } from './export.js';
import { CitizenStoryWorkflow } from './e2e.js';
import { PrecedentAnalysisWorkflow } from './precedent-analysis.js';
import { ResearchMemoWorkflow } from './research-memo.js';

export * from './intake.js';
export * from './classify.js';
export * from './evidence-checklist.js';
export * from './retrieval.js';
export * from './petition-draft.js';
export * from './validation.js';
export * from './lawyer-review.js';
export * from './export.js';
export * from './tools.js';
export * from './e2e.js';
export * from './precedent-analysis.js';
export * from './research-memo.js';

export const BUNDLED_WORKFLOWS: readonly WorkflowDefinition[] = [
  IntakeWorkflow,
  IssueClassifierWorkflow,
  EvidenceChecklistWorkflow,
  RetrievalWorkflow,
  PetitionDraftWorkflow,
  LegalValidationWorkflow,
  LawyerReviewWorkflow,
  ExportWorkflow,
  CitizenStoryWorkflow,
  PrecedentAnalysisWorkflow,
  ResearchMemoWorkflow,
];

/** Register every bundled workflow into a registry. */
export function createBundledWorkflowRegistry(): WorkflowRegistry {
  const r = new WorkflowRegistry();
  for (const w of BUNDLED_WORKFLOWS) r.register(w);
  return r;
}

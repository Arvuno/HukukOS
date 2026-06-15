/**
 * Tool registry export — all 15 MCP tools grouped by domain.
 */
import type { ToolRegistry } from './registry.js';
import {
  makeCreateMatterTool,
  makeGetMatterTool,
  makeUpdateMatterTool,
} from './matter.js';
import {
  makeClassifyIssueTool,
  makeExtractFactsTool,
  makeGenerateMissingQuestionsTool,
} from './intake.js';
import {
  makeSearchLegislationTool,
  makeSearchPrecedentsTool,
  makeRetrieveForMatterTool,
  makeExplainSourcesTool,
} from './retrieval.js';
import {
  makeGeneratePetitionDraftTool,
  makeValidateDraftTool,
  makeExportDocumentTool,
} from './document.js';
import {
  makeGenerateEvidenceChecklistTool,
  makeLawyerReviewNotesTool,
} from './review.js';

export function registerAllTools(reg: ToolRegistry): void {
  // Matter aggregate
  reg.add(makeCreateMatterTool());
  reg.add(makeGetMatterTool());
  reg.add(makeUpdateMatterTool());

  // Intake agent workflows
  reg.add(makeClassifyIssueTool());
  reg.add(makeExtractFactsTool());
  reg.add(makeGenerateMissingQuestionsTool());

  // Retrieval
  reg.add(makeSearchLegislationTool());
  reg.add(makeSearchPrecedentsTool());
  reg.add(makeRetrieveForMatterTool());
  reg.add(makeExplainSourcesTool());

  // Document lifecycle
  reg.add(makeGeneratePetitionDraftTool());
  reg.add(makeValidateDraftTool());
  reg.add(makeExportDocumentTool());

  // Review
  reg.add(makeGenerateEvidenceChecklistTool());
  reg.add(makeLawyerReviewNotesTool());
}

export {
  ToolRegistry,
  zodToInputSchema,
  type ToolDefinition,
  type ToolHandler,
} from './registry.js';

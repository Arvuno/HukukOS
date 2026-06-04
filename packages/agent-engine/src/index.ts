/**
 * @hukukos/agent-engine
 *
 * Public surface of the HukukOS agent engine.
 *
 * The engine is the heart of the platform: it is the deterministic glue
 * between the LLM provider, the RAG package, the legal DSL, and the
 * UI. It exposes:
 *
 *  - **Providers** — `LlmProvider` interface, `StubLlmProvider` for tests.
 *  - **Run model** — `AgentRun`, `AgentStep`, `RunStatus`, `Persona`,
 *                     `InMemoryAgentRunStore`.
 *  - **Events**    — `AgentEventEmitter` for UI streaming.
 *  - **Tools**     — `Tool` interface, `ToolRegistry`, `defineTool`.
 *  - **Workflows** — `WorkflowDefinition`, `WorkflowRegistry`,
 *                     `WorkflowRegistry`, `substituteTemplate`.
 *  - **Engine**    — `AgentEngine` (the runtime).
 *  - **Workflows** — bundled workflows: `intake`, `classify`, …,
 *                     `e2e` (`citizen-story`).
 */

// ---------- Provider ----------
export type {
  ChatMessage,
  ChatOptions,
  ChatUsage,
  ChatResult,
  JsonSchema,
  StructuredRequest,
  StructuredResult,
  StreamChunk,
  StreamOptions,
  LlmProvider,
} from './provider.js';
export { StubLlmProvider } from './provider.js';

// ---------- Run model ----------
export {
  KNOWN_RUN_STATUSES,
  TERMINAL_RUN_STATUSES,
  KNOWN_PERSONAS,
  KNOWN_STEP_KINDS,
  KNOWN_STEP_STATUSES,
  AgentStepSchema,
  AgentRunSchema,
  InMemoryAgentRunStore,
  createAgentRun,
  isTerminalRunStatus,
  newRunId,
  newStepId,
  resetIdCounters,
  asMatterId,
} from './run.js';
export type {
  RunStatus,
  Persona,
  StepKind,
  StepStatus,
  AgentStep,
  Snapshot,
  AgentRun,
  AgentRunInput,
  AgentRunStore,
} from './run.js';

// ---------- Events ----------
export { AgentEventEmitter } from './events.js';
export type { AgentEngineEvent, AgentEngineEventHandler } from './events.js';

// ---------- Tools ----------
export type { ToolSpec, Tool, ToolContext, ToolRisk } from './tool.js';
export { ToolRegistry, defineTool } from './tool.js';

// ---------- Workflows ----------
export type {
  StepDefinitionBase,
  LlmStepDefinition,
  ToolStepDefinition,
  FinalizeStepDefinition,
  WorkflowStepDefinition,
  WorkflowDefinition,
} from './workflow.js';
export { WorkflowRegistry, substituteTemplate } from './workflow.js';

// ---------- Engine ----------
export {
  AgentEngine,
  WorkflowNotFoundError,
  PersonaNotAllowedError,
  StepExecutionError,
} from './engine.js';
export type { AgentEngineOptions, RunRequest, StepRuntimeContext } from './engine.js';

// ---------- Bundled workflows ----------
export {
  // Workflows
  IntakeWorkflow,
  IssueClassifierWorkflow,
  EvidenceChecklistWorkflow,
  RetrievalWorkflow,
  PetitionDraftWorkflow,
  LegalValidationWorkflow,
  LawyerReviewWorkflow,
  ExportWorkflow,
  CitizenStoryWorkflow,
  BUNDLED_WORKFLOWS,
  createBundledWorkflowRegistry,
  // Tools
  DetectMissingFieldsTool,
  SuggestAuthoritiesTool,
  PickTemplateTool,
  RagRetrieveTool,
  ExportDocumentTool,
  createBuiltInToolRegistry,
} from './workflows/index.js';
export type {
  IntakeExtraction,
  MissingFieldsReport,
  IssueClassification,
  AuthoritySuggestions,
  EvidenceChecklist,
  RetrievalCandidates,
  PetitionDraft,
  ValidationReport,
  LawyerReviewNotes,
  ExportRecord,
} from './workflows/index.js';

// ---------- Legacy surface (preserved) ----------
//
// The original `LegalDraftAgent` and the older `chat`-style `LlmProvider`
// are re-exported so existing callers (apps/api smoke tests) keep working
// while the rest of the engine moves to the new APIs.
export { LegalDraftAgent } from './agent.js';
export type { AgentRequest, AgentStep as LegacyAgentStep, AgentResult } from './agent.js';

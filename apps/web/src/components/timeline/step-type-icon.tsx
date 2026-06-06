import { BookOpen, ClipboardCheck, FileText, ListChecks, PenLine, Sparkles, Workflow, Wrench } from 'lucide-react';
import type { StepKindT } from '@/lib/api/schemas/agent-run';

// Engine-aligned step kinds. Subset mirrors the enum in @hukukos/agent-engine.
// Mapped icons: classify=Workflow, intake=Sparkles, retrieve=BookOpen,
// evidence_check=ListChecks, draft=PenLine, validate=ClipboardCheck,
// export=FileText, clarify=UserCheck (reused below), tool/subagent=Wrench, wait=Loader.
const map: Partial<Record<StepKindT, React.ComponentType<{ className?: string }>>> = {
  classify: Workflow,
  intake: Sparkles,
  retrieve: BookOpen,
  evidence_check: ListChecks,
  draft: PenLine,
  validate: ClipboardCheck,
  review: ClipboardCheck,
  export: FileText,
  tool: Wrench,
  subagent: Wrench,
  wait: Wrench,
};

const fallback = Sparkles;

export function StepTypeIcon({ type, className }: { type: StepKindT; className?: string }) {
  const Icon = map[type] ?? fallback;
  return <Icon className={className ?? 'h-3.5 w-3.5'} aria-hidden />;
}

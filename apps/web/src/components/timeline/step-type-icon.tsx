import { BookOpen, ClipboardCheck, FileText, ListChecks, PenLine, Sparkles, Workflow } from 'lucide-react';
import type { StepTypeT } from '@/lib/api/schemas/agent-run';

const map: Record<StepTypeT, React.ComponentType<{ className?: string }>> = {
  intake: Sparkles,
  classify: Workflow,
  retrieve_sources: BookOpen,
  checklist: ListChecks,
  draft: PenLine,
  review_citations: ClipboardCheck,
  finalize: FileText,
};

export function StepTypeIcon({ type, className }: { type: StepTypeT; className?: string }) {
  const Icon = map[type];
  return <Icon className={className ?? 'h-3.5 w-3.5'} aria-hidden />;
}

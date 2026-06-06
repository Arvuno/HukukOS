import { StepStatusIcon } from './step-status-icon';
import { StepTypeIcon } from './step-type-icon';
import { cn } from '@/lib/utils';
import type { AgentStepT } from '@/lib/api/schemas/agent-run';

export function TimelineStep({ step, onClick, active }: { step: AgentStepT; onClick?: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={`timeline-step-${step.id}`}
      data-active={active}
      data-status={step.status}
      data-kind={step.kind}
      className={cn(
        'flex w-full items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-left font-sans text-sm transition-colors hover:bg-muted',
        active && 'ring-2 ring-ring ring-offset-2 ring-offset-background',
      )}
    >
      <span className="rounded bg-muted p-1 text-muted-foreground"><StepTypeIcon type={step.kind} /></span>
      <span className="flex-1 truncate">{step.label}</span>
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <StepStatusIcon status={step.status} />
        {step.durationMs !== undefined && <span className="font-mono">{(step.durationMs / 1000).toFixed(1)}s</span>}
      </span>
    </button>
  );
}

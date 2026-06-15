import { TimelineStep } from './timeline-step';
import { cn } from '@/lib/utils';
import type { AgentStepT } from '@/lib/api/schemas/agent-run';

interface Props {
  steps: AgentStepT[];
  onSelect?: (id: string) => void;
  activeId?: string;
  vertical?: boolean;
}

export function TimelineStepList({ steps, onSelect, activeId, vertical }: Props) {
  if (vertical) {
    return (
      <ol className="relative space-y-0">
        {steps.map((s, i) => (
          <li key={s.id} className="relative pl-10 pb-4 last:pb-0">
            {i < steps.length - 1 && (
              <div className="absolute left-[18px] top-10 h-[calc(100%-16px)] w-px bg-border" aria-hidden />
            )}
            <div className="absolute left-0 top-3 z-10">
              <span className={cn(
                'block h-9 w-9 rounded-full border-4 border-background',
                s.status === 'succeeded' ? 'bg-success/15' :
                s.status === 'running' ? 'bg-primary/15' :
                s.status === 'failed' ? 'bg-destructive/15' :
                'bg-muted',
              )} />
            </div>
            <TimelineStep step={s} active={activeId === s.id} onClick={() => onSelect?.(s.id)} />
          </li>
        ))}
      </ol>
    );
  }

  return (
    <ol className="space-y-1.5">
      {steps.map((s) => (
        <li key={s.id}>
          <TimelineStep step={s} active={activeId === s.id} onClick={() => onSelect?.(s.id)} />
        </li>
      ))}
    </ol>
  );
}

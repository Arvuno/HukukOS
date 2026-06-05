import { TimelineStep } from './timeline-step';
import type { AgentStepT } from '@/lib/api/schemas/agent-run';

interface Props {
  steps: AgentStepT[];
  onSelect?: (id: string) => void;
  activeId?: string;
}

export function TimelineStepList({ steps, onSelect, activeId }: Props) {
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

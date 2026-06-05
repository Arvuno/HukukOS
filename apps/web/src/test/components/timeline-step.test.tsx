import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TimelineStep } from '@/components/timeline/timeline-step';
import type { AgentStepT } from '@/lib/api/schemas/agent-run';

const baseStep: AgentStepT = {
  id: 's1',
  type: 'draft',
  status: 'complete',
  name: 'Taslak oluşturma',
  summary: 'Dilekçe bölümleri üretildi.',
  durationMs: 2400,
};

describe('TimelineStep', () => {
  it('renders the step name and data attributes', () => {
    render(<TimelineStep step={baseStep} />);
    const el = screen.getByTestId('timeline-step-s1');
    expect(el).toHaveAttribute('data-status', 'complete');
    expect(el).toHaveTextContent('Taslak oluşturma');
  });

  it('shows duration in seconds when present', () => {
    render(<TimelineStep step={baseStep} />);
    expect(screen.getByText('2.4s')).toBeInTheDocument();
  });

  it('invokes onClick when clicked', () => {
    const onClick = vi.fn();
    render(<TimelineStep step={baseStep} onClick={onClick} />);
    fireEvent.click(screen.getByTestId('timeline-step-s1'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

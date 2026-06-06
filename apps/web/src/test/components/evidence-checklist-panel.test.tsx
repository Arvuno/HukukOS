import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EvidenceChecklistPanel } from '@/components/workspace/evidence-checklist-panel';
import type { EvidenceChecklistItem } from '@/lib/agent/extract-classify';

const sample: EvidenceChecklistItem[] = [
  { label: 'İş sözleşmesi', priority: 90, rationale: 'Ana delil' },
  { label: 'Tanık ifadesi', priority: 60, rationale: 'Destekleyici' },
  { label: 'E-posta yazışmaları', priority: 40 },
];

describe('EvidenceChecklistPanel', () => {
  it('renders all items with priorities', () => {
    render(<EvidenceChecklistPanel items={sample} />);
    expect(screen.getByText('İş sözleşmesi')).toBeInTheDocument();
    expect(screen.getByText('Tanık ifadesi')).toBeInTheDocument();
    expect(screen.getByText('E-posta yazışmaları')).toBeInTheDocument();
    expect(screen.getByText('Yüksek öncelik')).toBeInTheDocument();
    expect(screen.getByText('Öncelikli')).toBeInTheDocument();
  });

  it('renders nothing when items is empty', () => {
    const { container } = render(<EvidenceChecklistPanel items={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('toggles local state when no onToggle prop is given', () => {
    render(<EvidenceChecklistPanel items={sample} />);
    const btn = screen.getByTestId('evidence-checkbox-0');
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(btn);
    expect(btn).toHaveAttribute('aria-pressed', 'true');
  });

  it('invokes onToggle with index and checked state', () => {
    const onToggle = vi.fn();
    render(<EvidenceChecklistPanel items={sample} onToggle={onToggle} />);
    fireEvent.click(screen.getByTestId('evidence-checkbox-1'));
    expect(onToggle).toHaveBeenCalledWith(1, true);
  });
});

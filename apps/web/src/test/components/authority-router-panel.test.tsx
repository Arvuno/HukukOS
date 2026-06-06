import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AuthorityRouterPanel } from '@/components/workspace/authority-router-panel';
import type { ClassificationSuggestion } from '@/lib/agent/extract-classify';

let mockMode: 'citizen' | 'lawyer' = 'citizen';
vi.mock('@/lib/mode', () => ({
  useMode: () => ({ isLawyer: mockMode === 'lawyer', isCitizen: mockMode === 'citizen' }),
}));

describe('AuthorityRouterPanel', () => {
  it('renders the empty-state card when the engine produced no authorities', () => {
    mockMode = 'lawyer';
    render(<AuthorityRouterPanel suggestion={{ authorities: [] }} />);
    expect(screen.getByText('Önerilen başvuru yeri')).toBeInTheDocument();
    expect(screen.queryByTestId('authority-router-lawyer')).not.toBeInTheDocument();
  });

  it('citizen mode shows a single, big recommendation', () => {
    mockMode = 'citizen';
    const suggestion: ClassificationSuggestion = {
      primaryDomain: 'is_hukuku',
      agentConfidence: 0.82,
      authorities: [
        { name: 'İstanbul Anadolu İş Mahkemesi', kind: 'court', confidence: 0.88, rationale: 'İş sözleşmesi uyuşmazlığı' },
      ],
    };
    render(<AuthorityRouterPanel suggestion={suggestion} />);
    expect(screen.getByTestId('authority-router-citizen')).toBeInTheDocument();
    expect(screen.getByText('İstanbul Anadolu İş Mahkemesi')).toBeInTheDocument();
    expect(screen.getByText('İş sözleşmesi uyuşmazlığı')).toBeInTheDocument();
  });

  it('lawyer mode renders a ranked table with one row per authority', () => {
    mockMode = 'lawyer';
    const suggestion: ClassificationSuggestion = {
      primaryDomain: 'is_hukuku',
      agentConfidence: 0.74,
      authorities: [
        { name: 'İş Mahkemesi', kind: 'court', confidence: 0.9, rationale: 'Birincil' },
        { name: 'Bölge Adliye Mahkemesi', kind: 'court', confidence: 0.55, rationale: 'İstinaf' },
      ],
    };
    render(<AuthorityRouterPanel suggestion={suggestion} />);
    expect(screen.getByTestId('authority-router-lawyer')).toBeInTheDocument();
    expect(screen.getByTestId('authority-row-0')).toHaveTextContent('İş Mahkemesi');
    expect(screen.getByTestId('authority-row-1')).toHaveTextContent('Bölge Adliye Mahkemesi');
    expect(screen.getAllByText(/Mahkeme/i).length).toBeGreaterThanOrEqual(1);
  });

  it('invokes onContinue when the citizen CTA is clicked', () => {
    mockMode = 'citizen';
    const onContinue = vi.fn();
    render(
      <AuthorityRouterPanel
        suggestion={{
          authorities: [{ name: 'X', kind: 'court', confidence: 0.5, rationale: 'r' }],
        }}
        onContinue={onContinue}
      />,
    );
    screen.getByRole('button', { name: /devam et/i }).click();
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});

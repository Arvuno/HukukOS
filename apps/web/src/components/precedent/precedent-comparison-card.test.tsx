import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { PrecedentComparisonCard } from './precedent-comparison-card';

const makeWrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
};

const base = {
  id: 'p1', court: 'Yargıtay', chamber: '9. Hukuk Dairesi',
  decisionNumber: '2020/1234', caseNumber: '2019/5678',
  decisionDate: '2020-06-15', title: 't', topic: 'Kıdem tazminatı',
  summary: 's',
  matchedFacts: [{ text: 'f1', source: 'matter' as const, overlapScore: 0.4 }],
  differences: [],
  relevanceScore: 0.72,
  relevanceBreakdown: { relevance: 0.7, authority: 0.8, freshness: 0.6, overlap: 0.12 },
  cautionFlags: ['outdated_source'],
  narrativeExplanation: 'Sınırlı ilgi.',
  sourceUrl: 'https://example.com',
};

describe('PrecedentComparisonCard', () => {
  it('renders court + chamber + decision + case number', () => {
    render(<PrecedentComparisonCard precedent={base} matterId="m1" />, { wrapper: makeWrapper() });
    expect(screen.getByText('Yargıtay')).toBeInTheDocument();
    expect(screen.getByText('9. Hukuk Dairesi')).toBeInTheDocument();
    expect(screen.getByText('2020/1234')).toBeInTheDocument();
    expect(screen.getByText('2019/5678')).toBeInTheDocument();
  });

  it('shows "metadata unavailable" badge for missing fields', () => {
    render(<PrecedentComparisonCard precedent={{ ...base, chamber: undefined, caseNumber: undefined }} matterId="m1" />, { wrapper: makeWrapper() });
    expect(screen.getAllByText(/metadata unavailable/i).length).toBeGreaterThan(0);
  });

  it('renders caution flag badge', () => {
    render(<PrecedentComparisonCard precedent={base} matterId="m1" />, { wrapper: makeWrapper() });
    expect(screen.getByText(/outdated_source/i)).toBeInTheDocument();
  });

  it('renders the narrative', () => {
    render(<PrecedentComparisonCard precedent={base} matterId="m1" />, { wrapper: makeWrapper() });
    expect(screen.getByText('Sınırlı ilgi.')).toBeInTheDocument();
  });

  it('renders the source URL link when present', () => {
    render(<PrecedentComparisonCard precedent={base} matterId="m1" />, { wrapper: makeWrapper() });
    expect(screen.getByRole('link', { name: /kaynağı aç/i })).toHaveAttribute('href', 'https://example.com');
  });
});

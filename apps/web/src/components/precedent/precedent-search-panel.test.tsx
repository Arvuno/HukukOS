import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { PrecedentSearchPanel } from './precedent-search-panel';

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(QueryClientProvider, { client: new QueryClient() }, children);

describe('PrecedentSearchPanel', () => {
  it('shows empty-state when no search has been performed', () => {
    render(<PrecedentSearchPanel matterId="m1" onAnalysisStart={vi.fn()} />, { wrapper });
    expect(screen.getByText(/henüz bir tarama yapılmadı/i)).toBeInTheDocument();
  });

  it('renders the search input and analyze button', () => {
    render(<PrecedentSearchPanel matterId="m1" onAnalysisStart={vi.fn()} />, { wrapper });
    // The shared <Input> does not have type="search", so ARIA role is textbox, not searchbox.
    // Use the labeled query (aria-label="İçtihat ara") instead.
    expect(screen.getByTestId('precedent-search-input')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /analiz başlat/i })).toBeInTheDocument();
  });
});

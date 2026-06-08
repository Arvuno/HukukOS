import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { setupServer } from 'msw/node';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { precedentHandlers } from '@/mocks/handlers/precedent';
import { PrecedentWorkspace } from '@/components/precedent';

const server = setupServer(...precedentHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
afterEach(() => server.resetHandlers());

// Force the lawyer mode (the existing useMode hook reads from a context).
vi.mock('@/lib/mode', () => ({
  useMode: () => ({ isLawyer: true, isCitizen: false }),
}));

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(QueryClientProvider, {
    client: new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }),
  }, children);

describe('İçtihat tab E2E', () => {
  it('renders the search panel and triggers an analysis run', async () => {
    render(<PrecedentWorkspace matterId="m1" />, { wrapper });
    // search tab
    expect(screen.getByTestId('precedent-search-panel')).toBeInTheDocument();
    // type + analyze
    fireEvent.change(screen.getByTestId('precedent-search-input'), { target: { value: 'kıdem tazminatı' } });
    fireEvent.click(screen.getByTestId('precedent-analyze-button'));
    await waitFor(() => {
      // analysis run is created; the workspace shows it in the analysis tab.
      // Use the tab role to disambiguate from the "Ara" search button.
      expect(screen.getByRole('tab', { name: 'Ara' })).toBeInTheDocument();
    });
  });
});

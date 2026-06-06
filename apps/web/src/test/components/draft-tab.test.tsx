import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DocumentT } from '@/lib/api/schemas/document';
import { DraftTab } from '@/components/workspace/draft-tab';

let mockMode: 'lawyer' | 'citizen' = 'lawyer';
vi.mock('@/lib/mode', () => ({
  useMode: () => ({ isLawyer: mockMode === 'lawyer', isCitizen: mockMode === 'citizen' }),
}));

const startMutateAsync = vi.fn().mockResolvedValue({ id: 'run_1' });
vi.mock('@/lib/hooks/use-start-agent-run', () => ({
  useStartAgentRun: () => ({ mutateAsync: startMutateAsync, isPending: false }),
}));

const editMutate = vi.fn();
vi.mock('@/lib/hooks/use-document-edit', () => ({
  useDocumentVersions: () => ({ data: [] }),
  useDocumentEdit: () => ({ mutate: editMutate, isPending: false }),
}));

const matterId = 'matter_1';
const docsKey = ['documents', 'matter', matterId];

function renderTab(qc: QueryClient) {
  return render(
    <QueryClientProvider client={qc}>
      <DraftTab matterId={matterId} />
    </QueryClientProvider>,
  );
}

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, refetchInterval: false } },
  });
}

function seedDocument(qc: QueryClient, doc: Partial<DocumentT> = {}): DocumentT {
  const full: DocumentT = {
    id: 'doc_1',
    matterId,
    title: 'Dilekçe',
    status: 'draft',
    format: 'html',
    body: '<p>Merhaba HukukOS.</p>',
    marginalia: [],
    version: 1,
    createdAt: '2026-06-06T00:00:00Z',
    updatedAt: '2026-06-06T00:00:00Z',
    ...doc,
  };
  qc.setQueryData(docsKey, [full]);
  return full;
}

describe('DraftTab', () => {
  it('shows the empty state with a generate button when no document exists', async () => {
    mockMode = 'lawyer';
    const qc = makeClient();
    qc.setQueryData(docsKey, []);
    renderTab(qc);

    expect(screen.getByTestId('draft-tab-empty')).toBeInTheDocument();
    const btn = screen.getByTestId('draft-generate-button');
    expect(btn).toHaveTextContent(/Taslak üret/);

    fireEvent.click(btn);
    await waitFor(() => {
      expect(startMutateAsync).toHaveBeenCalledWith({
        persona: 'lawyer_co_pilot',
        workflow: 'petition-draft',
        input: {},
      });
    });
  });

  it('renders the editor with the document body and version metadata when one exists', () => {
    mockMode = 'lawyer';
    const qc = makeClient();
    const doc = seedDocument(qc, { title: 'İş davası dilekçesi', version: 3, format: 'html' });
    renderTab(qc);

    expect(screen.getByTestId('draft-tab')).toBeInTheDocument();
    expect(screen.getByText(doc.title)).toBeInTheDocument();
    expect(
      screen.getByText((_, el) => el?.textContent === 'v3 · html'),
    ).toBeInTheDocument();
    const editor = screen.getByTestId('draft-editor');
    expect(editor).toHaveValue(doc.body);
    // Lawyer mode: editor is writable, no readonly attribute.
    expect(editor).not.toHaveAttribute('readonly');
    // ValidationWarningsPanel renders its empty state.
    expect(screen.getByTestId('validation-warnings-empty')).toBeInTheDocument();
  });

  it('renders the editor as read-only when the user is in citizen mode', () => {
    mockMode = 'citizen';
    const qc = makeClient();
    seedDocument(qc);
    renderTab(qc);

    expect(screen.getByTestId('draft-editor')).toHaveAttribute('readonly');
  });
});

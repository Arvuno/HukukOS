import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { IntakeComposer } from '@/components/workspace/intake-composer';

const intakeMutate = vi.fn();
const startMutate = vi.fn();
const onSubmitted = vi.fn();

vi.mock('@/lib/hooks/use-intake', () => ({
  useIntake: () => ({
    mutateAsync: intakeMutate,
    isPending: false,
  }),
}));

vi.mock('@/lib/hooks/use-start-agent-run', () => ({
  useStartAgentRun: () => ({
    mutateAsync: startMutate,
    isPending: false,
  }),
}));

vi.mock('@/lib/mode', () => ({
  useMode: () => ({ isLawyer: false, isCitizen: true }),
}));

const renderComposer = () => {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <IntakeComposer matterId="mat_1" onSubmitted={onSubmitted} />
    </QueryClientProvider>,
  );
};

describe('IntakeComposer', () => {
  beforeEach(() => {
    intakeMutate.mockReset();
    startMutate.mockReset();
    onSubmitted.mockReset();
    intakeMutate.mockResolvedValue({ id: 'mat_1' });
    startMutate.mockResolvedValue({ id: 'run_1' });
  });

  it('does not submit when text is too short', async () => {
    renderComposer();
    const ta = screen.getByRole('textbox');
    fireEvent.change(ta, { target: { value: 'kısa' } });
    fireEvent.click(screen.getByRole('button', { name: /Hikâyemi gönder/i }));
    expect(intakeMutate).not.toHaveBeenCalled();
  });

  it('submits on Cmd/Ctrl+Enter with sufficient text', async () => {
    renderComposer();
    const ta = screen.getByRole('textbox');
    fireEvent.change(ta, { target: { value: 'Olay şudur: işveren yazılı bildirim yapmadan iş akdimi feshetti. En az 20 karakter.' } });
    fireEvent.keyDown(ta, { key: 'Enter', code: 'Enter', metaKey: true });
    await waitFor(() => {
      expect(intakeMutate).toHaveBeenCalledWith({ story: expect.stringContaining('Olay şudur') });
    });
    await waitFor(() => {
      expect(startMutate).toHaveBeenCalledWith(
        expect.objectContaining({ workflow: 'intake', persona: 'citizen_assistant' }),
      );
    });
    await waitFor(() => {
      expect(onSubmitted).toHaveBeenCalledWith('run_1');
    });
  });
});

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MissingQuestionsPanel } from '@/components/workspace/missing-questions-panel';

describe('MissingQuestionsPanel', () => {
  it('shows the empty-success state when there are no questions', () => {
    render(<MissingQuestionsPanel questions={[]} onAnswer={vi.fn()} />);
    expect(screen.getByTestId('missing-empty')).toBeInTheDocument();
    expect(screen.getByText(/Eksik bilgi yok/)).toBeInTheDocument();
  });

  it('renders questions and submits via onAnswer when the button is clicked', async () => {
    const onAnswer = vi.fn();
    render(
      <MissingQuestionsPanel
        questions={[
          {
            prompt: 'Ne zaman feshedildiniz?',
            required: true,
            ordinal: 1,
            key: 'fesih_tarihi',
          },
          {
            prompt: 'Yazılı bildirim aldınız mı?',
            required: false,
            ordinal: 2,
            key: 'yazili_bildirim',
          },
        ]}
        onAnswer={onAnswer}
      />,
    );
    expect(screen.getByTestId('missing-questions-panel')).toBeInTheDocument();
    const textboxes = screen.getAllByRole('textbox');
    expect(textboxes).toHaveLength(2);
    fireEvent.change(textboxes[0]!, { target: { value: '12 Nisan 2026' } });
    fireEvent.click(
      screen.getAllByRole('button', { name: /Cevabı kaydet/i })[0]!,
    );
    await waitFor(() => {
      expect(onAnswer).toHaveBeenCalledWith('fesih_tarihi', '12 Nisan 2026');
    });
  });

  it('disables the submit button when the answer is empty', () => {
    render(
      <MissingQuestionsPanel
        questions={[{ prompt: 'X?', key: 'k', required: true }]}
        onAnswer={vi.fn()}
      />,
    );
    const button = screen.getByRole('button', { name: /Cevabı kaydet/i });
    expect(button).toBeDisabled();
  });
});

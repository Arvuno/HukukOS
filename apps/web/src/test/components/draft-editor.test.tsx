import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DraftEditor } from '@/components/workspace/draft-editor';

describe('DraftEditor', () => {
  it('renders a textarea with the draft body and saves on blur', async () => {
    const onSave = vi.fn();
    render(<DraftEditor initial="Merhaba dünya." onSave={onSave} readOnly={false} />);
    const ta = screen.getByRole('textbox');
    fireEvent.change(ta, { target: { value: 'Merhaba HukukOS.' } });
    fireEvent.blur(ta);
    await waitFor(
      () => expect(onSave).toHaveBeenCalledWith('Merhaba HukukOS.'),
      { timeout: 3000 },
    );
  });

  it('is read-only in citizen mode', () => {
    render(<DraftEditor initial="..." onSave={() => {}} readOnly />);
    expect(screen.getByRole('textbox')).toHaveAttribute('readonly');
  });
});

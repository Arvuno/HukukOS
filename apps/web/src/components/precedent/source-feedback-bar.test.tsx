import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SourceFeedbackBar } from './source-feedback-bar';

describe('SourceFeedbackBar', () => {
  it('calls onFeedback(true) when "useful" is clicked', () => {
    const fn = vi.fn();
    render(<SourceFeedbackBar onFeedback={fn} matterId="m1" precedentId="p1" />);
    fireEvent.click(screen.getByRole('button', { name: /faydalı/i }));
    expect(fn).toHaveBeenCalledWith(true, undefined);
  });

  it('calls onFeedback(false) when "not useful" is clicked', () => {
    const fn = vi.fn();
    render(<SourceFeedbackBar onFeedback={fn} matterId="m1" precedentId="p1" />);
    fireEvent.click(screen.getByRole('button', { name: /faydasız/i }));
    expect(fn).toHaveBeenCalledWith(false, undefined);
  });
});

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AttachToMatterButton } from './attach-to-matter-button';

describe('AttachToMatterButton', () => {
  it('shows "attach" label by default', () => {
    render(<AttachToMatterButton matterId="m1" precedentId="p1" onAttach={vi.fn()} isAttached={false} />);
    expect(screen.getByRole('button', { name: /İçtihadı bağla/i })).toBeInTheDocument();
  });

  it('shows "attached ✓" when already attached', () => {
    render(<AttachToMatterButton matterId="m1" precedentId="p1" onAttach={vi.fn()} isAttached />);
    expect(screen.getByText(/bağlı/i)).toBeInTheDocument();
  });

  it('calls onAttach with the optional note on confirm', () => {
    const fn = vi.fn();
    render(<AttachToMatterButton matterId="m1" precedentId="p1" onAttach={fn} isAttached={false} />);
    fireEvent.click(screen.getByRole('button', { name: /İçtihadı bağla/i }));
    fireEvent.click(screen.getByRole('button', { name: /onayla/i }));
    expect(fn).toHaveBeenCalledWith(undefined);
  });
});

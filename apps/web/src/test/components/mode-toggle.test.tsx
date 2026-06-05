import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ModeProvider } from '@/lib/mode/mode-provider';
import { ModeToggle } from '@/components/app-shell/mode-toggle';

describe('ModeToggle', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders the current mode label', () => {
    render(
      <ModeProvider>
        <ModeToggle />
      </ModeProvider>,
    );
    const button = screen.getByTestId('mode-toggle');
    expect(button).toHaveAttribute('data-mode', 'citizen');
    expect(button.textContent).toContain('Vatandaş');
  });

  it('toggles to lawyer on click', () => {
    render(
      <ModeProvider>
        <ModeToggle />
      </ModeProvider>,
    );
    const button = screen.getByTestId('mode-toggle');
    act(() => {
      fireEvent.click(button);
    });
    expect(button).toHaveAttribute('data-mode', 'lawyer');
    expect(button.textContent).toContain('Avukat');
  });

  it('persists to localStorage', () => {
    render(
      <ModeProvider>
        <ModeToggle />
      </ModeProvider>,
    );
    const button = screen.getByTestId('mode-toggle');
    act(() => {
      fireEvent.click(button);
    });
    expect(window.localStorage.getItem('hukukos.mode')).toBe('lawyer');
  });
});

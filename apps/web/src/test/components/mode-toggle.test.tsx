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

  // FOOTGUN-3 regression tests — protect the dataset wiring that
  // apps/web/src/app/globals.css [data-density=...] rules depend on.
  it('reads initial mode from localStorage on mount', () => {
    window.localStorage.setItem('hukukos.mode', 'lawyer');
    render(
      <ModeProvider>
        <ModeToggle />
      </ModeProvider>,
    );
    const button = screen.getByTestId('mode-toggle');
    expect(button).toHaveAttribute('data-mode', 'lawyer');
    expect(document.documentElement.getAttribute('data-mode')).toBe('lawyer');
    expect(document.documentElement.getAttribute('data-density')).toBe('compact');
  });

  it('writes data-mode and data-density to <html> on toggle', () => {
    render(
      <ModeProvider>
        <ModeToggle />
      </ModeProvider>,
    );
    expect(document.documentElement.getAttribute('data-density')).toBe('comfortable');
    act(() => {
      fireEvent.click(screen.getByTestId('mode-toggle'));
    });
    expect(document.documentElement.getAttribute('data-mode')).toBe('lawyer');
    expect(document.documentElement.getAttribute('data-density')).toBe('compact');
  });
});

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ValidationWarningsPanel } from '@/components/workspace/validation-warnings-panel';

describe('ValidationWarningsPanel', () => {
  it('renders the empty state when no warnings are provided', () => {
    render(<ValidationWarningsPanel warnings={[]} />);
    expect(screen.getByTestId('validation-warnings-empty')).toBeInTheDocument();
    expect(screen.getByText('Doğrulama uyarısı yok.')).toBeInTheDocument();
  });

  it('renders a single warning with the correct icon and text', () => {
    render(
      <ValidationWarningsPanel
        warnings={[{ severity: 'warning', message: 'Tarih bilgisi eksik olabilir.' }]}
      />,
    );
    expect(screen.getByTestId('validation-warnings-panel')).toBeInTheDocument();
    expect(screen.getByTestId('validation-warning-warning-0')).toBeInTheDocument();
    expect(screen.getByText('Tarih bilgisi eksik olabilir.')).toBeInTheDocument();
  });

  it('groups warnings by severity in error > warning > info order', () => {
    render(
      <ValidationWarningsPanel
        warnings={[
          { severity: 'error', message: 'Eksik zorunlu alan.' },
          { severity: 'warning', message: 'Belirsiz ifade.' },
          { severity: 'info', message: 'İçtihat önerisi var.' },
          { severity: 'warning', message: 'İkinci uyarı.' },
        ]}
      />,
    );
    expect(screen.getByTestId('validation-group-error')).toBeInTheDocument();
    expect(screen.getByTestId('validation-group-warning')).toBeInTheDocument();
    expect(screen.getByTestId('validation-group-info')).toBeInTheDocument();

    // Each warning is rendered.
    expect(screen.getByText('Eksik zorunlu alan.')).toBeInTheDocument();
    expect(screen.getByText('Belirsiz ifade.')).toBeInTheDocument();
    expect(screen.getByText('İçtihat önerisi var.')).toBeInTheDocument();
    expect(screen.getByText('İkinci uyarı.')).toBeInTheDocument();

    // Group labels show counts.
    expect(screen.getByText(/Hata · 1/)).toBeInTheDocument();
    expect(screen.getByText(/Uyarı · 2/)).toBeInTheDocument();
    expect(screen.getByText(/Bilgi · 1/)).toBeInTheDocument();

    // Order: error group appears before warning group appears before info group.
    const panel = screen.getByTestId('validation-warnings-panel');
    const order = [
      panel.querySelector('[data-testid="validation-group-error"]')?.compareDocumentPosition(
        panel.querySelector('[data-testid="validation-group-warning"]')!,
      ),
      panel.querySelector('[data-testid="validation-group-warning"]')?.compareDocumentPosition(
        panel.querySelector('[data-testid="validation-group-info"]')!,
      ),
    ];
    // DOCUMENT_POSITION_FOLLOWING === 4
    expect(order).toEqual([4, 4]);
  });
});

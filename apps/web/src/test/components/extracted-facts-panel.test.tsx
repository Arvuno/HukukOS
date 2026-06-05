import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ExtractedFactsPanel } from '@/components/workspace/extracted-facts-panel';

describe('ExtractedFactsPanel', () => {
  it('shows the empty state when extraction is null', () => {
    render(<ExtractedFactsPanel extraction={null} />);
    expect(screen.getByTestId('extracted-empty')).toBeInTheDocument();
    expect(screen.getByText(/Henüz çıkarım yapılmadı/)).toBeInTheDocument();
  });

  it('renders facts, parties, and evidence cards when extraction is provided', () => {
    render(
      <ExtractedFactsPanel
        extraction={{
          facts: [
            { summary: '4 yıldır çalışıyorum' },
            { summary: 'Yazılı bildirim yok' },
          ],
          parties: [{ name: 'Ayşe Kaya', role: 'plaintiff' }],
          evidence: [{ kind: 'document', description: 'İş sözleşmesi' }],
          summary: 'Haksız fesih',
        }}
      />,
    );
    expect(screen.getByTestId('extracted-facts-panel')).toBeInTheDocument();
    expect(screen.getByText('4 yıldır çalışıyorum')).toBeInTheDocument();
    expect(screen.getByText('Yazılı bildirim yok')).toBeInTheDocument();
    expect(screen.getByText('Ayşe Kaya')).toBeInTheDocument();
    expect(screen.getByText('İş sözleşmesi')).toBeInTheDocument();
  });

  it('shows section-level empty messages when arrays are empty', () => {
    render(
      <ExtractedFactsPanel
        extraction={{ facts: [], parties: [], evidence: [] }}
      />,
    );
    expect(screen.getByTestId('extracted-facts-panel')).toBeInTheDocument();
    expect(screen.getByText(/Henüz olay çıkarılmadı/)).toBeInTheDocument();
    expect(screen.getByText(/Henüz taraf tespit edilmedi/)).toBeInTheDocument();
    expect(screen.getByText(/Henüz delil listelenmedi/)).toBeInTheDocument();
  });
});

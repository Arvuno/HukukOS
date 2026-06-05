import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { LegalMatterHeader } from '@/components/workspace/legal-matter-header';
import type { LegalMatterT } from '@/lib/api/schemas/matter';

const baseMatter: LegalMatterT = {
  id: 'm1',
  title: 'Kira uyuşmazlığı',
  status: 'intake_in_progress',
  jurisdiction: 'TR',
  domain: 'kira',
  workflowType: 'dava',
  structuredDslJson: {},
  dslSchemaVersion: '1.0',
  createdAt: '2026-06-01T08:00:00.000+03:00',
  updatedAt: '2026-06-05T10:00:00.000+03:00',
};

describe('LegalMatterHeader', () => {
  it('renders title, status badge, jurisdiction, and updated-at', () => {
    render(<LegalMatterHeader matter={baseMatter} />);
    expect(screen.getByRole('heading', { name: 'Kira uyuşmazlığı' })).toBeInTheDocument();
    expect(screen.getByTestId('matter-status-badge')).toHaveTextContent('Bilgi toplama');
    expect(screen.getByTestId('legal-matter-header')).toHaveTextContent('TR');
    expect(screen.getByTestId('legal-matter-header')).toHaveTextContent('kira');
  });

  it('handles missing domain and workflowType gracefully', () => {
    render(
      <LegalMatterHeader
        matter={{
          ...baseMatter,
          id: 'm2',
          title: 'Boş',
          status: 'draft',
          domain: null,
          workflowType: null,
        }}
      />,
    );
    expect(screen.getByTestId('legal-matter-header')).toHaveTextContent('—');
  });
});

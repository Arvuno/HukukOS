import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ConfidencePill } from '@/components/citations/confidence-pill';
import { CitationCard } from '@/components/citations/citation-card';
import type { CitationT } from '@/lib/api/schemas/citation';

const baseCitation: CitationT = {
  id: 'c1',
  sourceId: 'src_1',
  sourceTitle: 'Test Kanunu',
  reference: 'm.1',
  excerpt: 'Bir örnek alıntı metni.',
  confidence: 'high',
};

describe('ConfidencePill', () => {
  it('renders the high label in green', () => {
    render(<ConfidencePill confidence="high" />);
    expect(screen.getByText('Yüksek')).toBeInTheDocument();
  });

  it('renders the medium label', () => {
    render(<ConfidencePill confidence="medium" />);
    expect(screen.getByText('Orta')).toBeInTheDocument();
  });

  it('renders the low label', () => {
    render(<ConfidencePill confidence="low" />);
    expect(screen.getByText('Düşük')).toBeInTheDocument();
  });
});

describe('CitationCard', () => {
  it('renders the reference and excerpt', () => {
    render(<CitationCard citation={baseCitation} />);
    expect(screen.getByText('m.1')).toBeInTheDocument();
    expect(screen.getByText('Bir örnek alıntı metni.')).toBeInTheDocument();
  });

  it('exposes a data-testid and data-active attribute', () => {
    render(<CitationCard citation={baseCitation} active />);
    const el = screen.getByTestId('citation-c1');
    expect(el).toHaveAttribute('data-active', 'true');
  });

  it('infers precedent, evidence, and template source badges from the citation reference', () => {
    const { rerender } = render(
      <CitationCard
        citation={{ ...baseCitation, id: 'c2', reference: 'Yargıtay 9. HD 2024/1234 E.' }}
      />,
    );
    expect(screen.getByText('İçtihat')).toBeInTheDocument();

    rerender(
      <CitationCard
        citation={{ ...baseCitation, id: 'c3', reference: 'Delil eki - ihtarname fotokopisi' }}
      />,
    );
    expect(screen.getByText('Kullanıcı delili')).toBeInTheDocument();

    rerender(
      <CitationCard
        citation={{ ...baseCitation, id: 'c4', reference: 'Şablon kuralı - genel yetki metni' }}
      />,
    );
    expect(screen.getByText('Şablon kuralı')).toBeInTheDocument();
  });
});

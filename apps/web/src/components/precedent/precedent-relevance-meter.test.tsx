import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PrecedentRelevanceMeter } from './precedent-relevance-meter';

describe('PrecedentRelevanceMeter', () => {
  it('renders the composite percentage', () => {
    render(
      <PrecedentRelevanceMeter
        score={0.72}
        breakdown={{ relevance: 0.7, authority: 0.8, freshness: 0.6, overlap: 0.12 }}
      />,
    );
    expect(screen.getByTestId('relevance-meter')).toHaveTextContent('72%');
  });

  it('labels "high" for score >= 0.75', () => {
    render(<PrecedentRelevanceMeter score={0.8} breakdown={{ relevance: 0.8, authority: 0.8, freshness: 0.8, overlap: 0.2 }} />);
    expect(screen.getByTestId('relevance-meter')).toHaveTextContent(/yüksek/i);
  });

  it('labels "limited" for score < 0.30', () => {
    render(<PrecedentRelevanceMeter score={0.2} breakdown={{ relevance: 0.2, authority: 0.2, freshness: 0.2, overlap: 0 }} />);
    expect(screen.getByTestId('relevance-meter')).toHaveTextContent(/sınırlı/i);
  });
});

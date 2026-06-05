import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { MatterStatusBadge } from '@/components/workspace/matter-status-badge';

describe('MatterStatusBadge', () => {
  it('renders the Turkish label and the right variant for in_review', () => {
    render(<MatterStatusBadge status="in_review" />);
    const el = screen.getByTestId('matter-status-badge');
    expect(el).toHaveTextContent('İncelemede');
    expect(el.dataset['variant']).toBe('warning');
  });

  it('falls back to a neutral label for unknown statuses', () => {
    render(<MatterStatusBadge status="filed" />);
    expect(screen.getByTestId('matter-status-badge')).toHaveTextContent('Dosyalandı');
  });

  it('handles unknown status with raw text and muted variant', () => {
    render(<MatterStatusBadge status="weird_state" />);
    const el = screen.getByTestId('matter-status-badge');
    expect(el).toHaveTextContent('weird_state');
    expect(el.dataset['variant']).toBe('muted');
  });

  it('renders draft as Taslak (muted)', () => {
    render(<MatterStatusBadge status="draft" />);
    const el = screen.getByTestId('matter-status-badge');
    expect(el).toHaveTextContent('Taslak');
    expect(el.dataset['variant']).toBe('muted');
  });

  it('renders ready_to_file as success', () => {
    render(<MatterStatusBadge status="ready_to_file" />);
    const el = screen.getByTestId('matter-status-badge');
    expect(el).toHaveTextContent('Dosyalanmaya hazır');
    expect(el.dataset['variant']).toBe('success');
  });
});

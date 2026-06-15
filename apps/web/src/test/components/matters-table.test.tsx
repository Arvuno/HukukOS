import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MattersTable } from '@/app/(app)/isler/matters-table';

vi.mock('@/lib/hooks', () => ({
  useMatters: () => ({
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    data: [
      {
        id: 'mat_demo_kvkk',
        title: 'KVKK veri silme başvurusu',
        domain: 'kvkk',
        workflowType: 'kvkk_application',
        status: 'in_review',
        jurisdiction: 'TR',
        structuredDslJson: {},
        dslSchemaVersion: '1.0',
        createdAt: '2026-05-28T09:00:00.000Z',
        updatedAt: '2026-06-12T13:40:00.000Z',
      },
      {
        id: 'mat_demo_deposit',
        title: 'Depozito iadesi için noter ihtarı',
        domain: 'kira-hukuku',
        workflowType: 'rental_dispute_notice',
        status: 'draft',
        jurisdiction: 'TR',
        structuredDslJson: {},
        dslSchemaVersion: '1.0',
        createdAt: '2026-05-02T08:00:00.000Z',
        updatedAt: '2026-06-09T09:20:00.000Z',
      },
    ],
  }),
}));

describe('MattersTable', () => {
  it('filters demo matters by query text', () => {
    render(<MattersTable />);

    expect(screen.getByText('KVKK veri silme başvurusu')).toBeInTheDocument();
    expect(screen.getByText('Depozito iadesi için noter ihtarı')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('İşlerde ara'), {
      target: { value: 'kvkk' },
    });

    expect(screen.getByText('KVKK veri silme başvurusu')).toBeInTheDocument();
    expect(screen.queryByText('Depozito iadesi için noter ihtarı')).not.toBeInTheDocument();
  });
});

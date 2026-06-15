import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { matterFixtures } from '@/mocks/fixtures/matters';
import { MattersTable } from '@/app/(app)/isler/matters-table';

vi.mock('@/lib/hooks', () => ({
  useMatters: () => ({
    data: matterFixtures.filter((matter) => matter.id.startsWith('mat_demo_')),
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

describe('Demo scenarios smoke', () => {
  it('renders the seeded demo scenario matters', async () => {
    render(<MattersTable />);

    expect(await screen.findByText('İYS ret sonrası banka spam aramaları')).toBeInTheDocument();
    expect(await screen.findByText('KVKK veri silme başvurusu')).toBeInTheDocument();
    expect(await screen.findByText('Öğrenci ulaşım kartı reddine idari itiraz')).toBeInTheDocument();
  });
});

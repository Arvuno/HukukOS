import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ResearchMemoPreview } from './research-memo-preview';
import type { ResearchMemoT } from '@/lib/api/schemas/precedent';

const sample: ResearchMemoT = {
  title: 'Test Memo',
  generatedAt: '2026-06-07T00:00:00Z',
  agentConfidence: 0.6,
  sections: [
    { title: 'Olay Özeti', body: 'Olay budur.', citedPrecedentIds: [] },
    { title: 'Hukuki Sorun', body: 'Sorun budur.', citedPrecedentIds: [] },
    { title: 'Uygulanacak İçtihatlar', body: 'İçtihat X uygulanır.', citedPrecedentIds: ['p1'] },
    { title: 'Karşıt Görüşler', body: 'Karşıt görüş Y.', citedPrecedentIds: [] },
    { title: 'Eksik Bilgi / Netleştirilmesi Gerekenler', body: 'SGK kaydı netleştirilmelidir.', citedPrecedentIds: [] },
    { title: 'Sonuç ve Öneri', body: 'Netleştirilmesi gerekir; kesin sonuç için ek belge beklenir.', citedPrecedentIds: [] },
  ],
};

describe('ResearchMemoPreview', () => {
  it('renders the title', () => {
    render(<ResearchMemoPreview memo={sample} matterId="m1" />);
    expect(screen.getByRole('heading', { name: 'Test Memo' })).toBeInTheDocument();
  });

  it('renders all 6 section headings', () => {
    render(<ResearchMemoPreview memo={sample} matterId="m1" />);
    expect(screen.getByText('Olay Özeti')).toBeInTheDocument();
    expect(screen.getByText('Hukuki Sorun')).toBeInTheDocument();
    expect(screen.getByText('Uygulanacak İçtihatlar')).toBeInTheDocument();
    expect(screen.getByText('Karşıt Görüşler')).toBeInTheDocument();
    expect(screen.getByText(/Eksik Bilgi/i)).toBeInTheDocument();
    expect(screen.getByText('Sonuç ve Öneri')).toBeInTheDocument();
  });

  it('shows an empty state when memo has no sections', () => {
    render(<ResearchMemoPreview memo={{ ...sample, sections: [] }} matterId="m1" />);
    expect(screen.getByText(/henüz üretilmedi/i)).toBeInTheDocument();
  });
});

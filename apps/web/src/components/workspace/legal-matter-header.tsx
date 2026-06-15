'use client';
import { MatterStatusBadge } from './matter-status-badge';
import type { LegalMatterT } from '@/lib/api/schemas/matter';
import { formatDate } from '@/lib/i18n/date';

export function LegalMatterHeader({ matter }: { matter: LegalMatterT }) {
  return (
    <header data-testid="legal-matter-header" className="flex flex-col gap-2">
      <p className="eyebrow">Dosya çalışma alanı</p>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-serif text-2xl font-semibold tracking-tight md:text-3xl">{matter.title}</h1>
        <MatterStatusBadge status={matter.status ?? 'draft'} />
      </div>
      <p className="font-sans text-xs text-muted-foreground">
        {matter.jurisdiction} · {matter.domain ?? '—'} · {matter.workflowType ?? '—'} ·
        {' '}güncellendi {formatDate(matter.updatedAt)}
      </p>
    </header>
  );
}

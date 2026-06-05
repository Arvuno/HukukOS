'use client';

import { useState } from 'react';
import { useCitationsForMatter } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { CitationGroup } from './citation-group';
import { Library } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  matterId: string;
  onJumpToDocument?: (anchor: string) => void;
  activeCitationId?: string;
  className?: string;
}

export function CitationSidebar({ matterId, onJumpToDocument, activeCitationId, className }: Props) {
  const citations = useCitationsForMatter(matterId);
  const [filter, setFilter] = useState('');

  if (citations.isLoading) return <LoadingSkeleton shape="list" className={className} />;
  if (citations.isError) return <ErrorState code="FETCH_FAILED" message="Alıntılar yüklenemedi." className={className} />;
  if (!citations.data || citations.data.length === 0) {
    return <EmptyState icon={<Library className="h-8 w-8" aria-hidden />} title="Henüz alıntı yok" description="Bu iş için kaynak eklenmedi." className={className} />;
  }

  const filtered = filter
    ? citations.data
        .map((g) => ({ ...g, citations: g.citations.filter((c) => c.reference.toLowerCase().includes(filter.toLowerCase()) || c.excerpt.toLowerCase().includes(filter.toLowerCase())) }))
        .filter((g) => g.citations.length > 0)
    : citations.data;

  return (
    <aside className={cn('flex h-full flex-col gap-3', className)}>
      <input
        type="search"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Alıntılarda ara…"
        className="h-9 w-full rounded-md border border-border bg-background px-3 font-sans text-sm placeholder:text-muted-foreground"
        aria-label="Alıntılarda ara"
      />
      {filtered.length === 0 ? (
        <p className="font-sans text-sm text-muted-foreground">Eşleşen alıntı yok.</p>
      ) : (
        <div className="space-y-5 overflow-auto pr-1">
          {filtered.map((g) => (
            <CitationGroup key={g.sourceId} group={g} onJumpToDocument={onJumpToDocument} activeCitationId={activeCitationId} />
          ))}
        </div>
      )}
    </aside>
  );
}

'use client';

import { useState } from 'react';
import { useCitationsForMatter } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { CitationGroup } from './citation-group';
import { BookMarked } from 'lucide-react';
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
    return (
      <EmptyState
        icon={<BookMarked className="h-7 w-7" aria-hidden />}
        title="Henüz alıntı yok"
        description="Bu iş için kaynak eklenmedi. Ajan çalışması tamamlandığında kaynaklar burada listelenecek."
        className={className}
      />
    );
  }

  const filtered = filter
    ? citations.data
        .map((g) => ({ ...g, citations: g.citations.filter((c) => c.reference.toLowerCase().includes(filter.toLowerCase()) || c.excerpt.toLowerCase().includes(filter.toLowerCase())) }))
        .filter((g) => g.citations.length > 0)
    : citations.data;

  const totalCount = citations.data.reduce((acc, g) => acc + g.citations.length, 0);

  return (
    <aside className={cn('surface-panel flex h-full flex-col gap-4 overflow-hidden p-4 md:p-5', className)}>
      <div className="space-y-3 border-b border-border/60 pb-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Dayanak dosyası</p>
            <h2 className="mt-1 font-serif text-xl font-semibold">Alıntılar ve kaynaklar</h2>
          </div>
          <span className="rounded-full border border-border/70 bg-background/75 px-3 py-1 font-mono text-[10px] text-muted-foreground">
            {totalCount} alıntı
          </span>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Resmi kaynaklar, içtihatlar, kullanıcı delilleri ve şablon kuralları tek listede izlenir.
        </p>
      </div>
      <input
        type="search"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Alıntılarda ara…"
        className="h-11 w-full rounded-xl border border-border bg-background px-3 font-sans text-sm placeholder:text-muted-foreground focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
        aria-label="Alıntılarda ara"
      />
      <div className="flex flex-wrap gap-2">
        {['Resmi kaynak', 'İçtihat', 'Kullanıcı delili', 'Şablon kuralı'].map((item) => (
          <span key={item} className="rounded-full border border-border/70 bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground">
            {item}
          </span>
        ))}
      </div>
      {filtered.length === 0 ? (
        <p className="py-6 text-center font-sans text-sm text-muted-foreground">Eşleşen alıntı yok.</p>
      ) : (
        <div className="space-y-6 overflow-auto pr-1">
          {filtered.map((g) => (
            <CitationGroup key={g.sourceId} group={g} onJumpToDocument={onJumpToDocument} activeCitationId={activeCitationId} />
          ))}
        </div>
      )}
    </aside>
  );
}

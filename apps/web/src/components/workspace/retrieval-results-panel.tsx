'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CitationCard, scoreToTier } from '@/components/citations/citation-card';
import { useMode } from '@/lib/mode';
import { useRetrieval } from '@/lib/hooks/use-retrieval';
import type { RetrievalItemT } from '@/lib/api/retrieve';

const kindLabels: Record<string, string> = {
  statute: 'Mevzuat',
  precedent: 'İçtihat',
  regulation: 'Yönetmelik',
  guidance: 'Kılavuz',
};

interface Props {
  matterId: string;
  /** Optional query — when present, fires a live retrieval and shows results. */
  query?: string;
}

/**
 * Retrieval results panel.
 *
 * Two data paths:
 * 1. If a query is provided, fire `useRetrieval` to score-and-fetch.
 * 2. Otherwise, render the empty-state.
 *
 * Citizens see the top 3 results, per-kind; lawyers see the full list.
 */
export function RetrievalResultsPanel({ matterId, query }: Props) {
  const { isLawyer } = useMode();
  const live = useRetrieval(matterId);

  const items: RetrievalItemT[] = query && live.data?.items ? live.data.items : [];

  const groups = useMemo(() => {
    const out: Record<string, RetrievalItemT[]> = {};
    for (const c of items) {
      (out[c.kind] ??= []).push(c);
    }
    return out;
  }, [items]);

  const visible = useMemo(() => {
    if (isLawyer) return groups;
    const sliced: Record<string, RetrievalItemT[]> = {};
    for (const [k, list] of Object.entries(groups)) sliced[k] = list.slice(0, 3);
    return sliced;
  }, [groups, isLawyer]);

  if (items.length === 0) {
    return (
      <Card data-testid="retrieval-results-panel-empty">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Eşleşen kaynaklar</CardTitle>
          <CardDescription>
            {query
              ? live.isPending
                ? 'Sorgu çalışıyor…'
                : 'Sorgu sonucu bulunamadı.'
              : 'Henüz bir tarama yapılmadı. Erişim adımı çalıştığında burada görünecek.'}
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div data-testid="retrieval-results-panel" className="space-y-3">
      {Object.entries(visible).map(([kind, list]) => (
        <Card key={kind} data-testid={`group-${kind}`}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">{kindLabels[kind] ?? kind}</CardTitle>
            <CardDescription>{list.length} sonuç</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {list.map((c) => (
              <CitationCard
                key={c.id}
                showScore
                score={c.score}
                citation={{
                  id: c.id,
                  sourceId: c.source ?? c.id,
                  sourceTitle: c.source ?? c.kind,
                  reference: c.locator ?? c.title,
                  excerpt: c.quote ?? c.title,
                  confidence: scoreToTier(c.score),
                }}
              />
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

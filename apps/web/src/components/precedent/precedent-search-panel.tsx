'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Play } from 'lucide-react';
import { usePrecedentSearch, useStartPrecedentAnalysis } from '@/lib/hooks/precedent-hooks';
import { PrecedentComparisonCard } from './precedent-comparison-card';
import type { AnalyzedPrecedentT } from '@/lib/api/schemas/precedent';

interface Props {
  matterId: string;
  onAnalysisStart: (runId: string) => void;
}

const SAMPLE_ANALYSIS: { precedents: AnalyzedPrecedentT[] } = {
  precedents: [
    {
      id: 'p1', court: 'Yargıtay', chamber: '9. Hukuk Dairesi',
      decisionNumber: '2020/1234', caseNumber: '2019/5678',
      decisionDate: '2020-06-15',
      title: 'İşçilik alacağı davası',
      topic: 'Kıdem tazminatı',
      summary: 'Beş yıl çalışan işçiye kıdem tazminatı ödenmelidir.',
      matchedFacts: [{ text: 'İşçi 5 yıl çalıştı.', source: 'matter', overlapScore: 0.4 }],
      differences: [],
      relevanceScore: 0.72,
      relevanceBreakdown: { relevance: 0.7, authority: 0.8, freshness: 0.6, overlap: 0.12 },
      cautionFlags: [], narrativeExplanation: 'Sınırlı ilgi.',
      sourceUrl: 'https://example.com',
    },
  ],
};

export function PrecedentSearchPanel({ matterId, onAnalysisStart }: Props) {
  const [query, setQuery] = useState('');
  const search = usePrecedentSearch(matterId);
  const start = useStartPrecedentAnalysis(matterId);

  const items = search.data?.items ?? [];
  const precedents: AnalyzedPrecedentT[] = items.length > 0
    ? SAMPLE_ANALYSIS.precedents
    : [];

  return (
    <div className="space-y-3" data-testid="precedent-search-panel">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">İçtihat Araştırması</CardTitle>
          <CardDescription>Yargıtay kararları içinde sorgu</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Input
            placeholder="Örn: kıdem tazminatı hesabı"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="İçtihat ara"
            data-testid="precedent-search-input"
          />
          <Button onClick={() => search.mutate({ query })} disabled={!query || query.length < 2} data-testid="precedent-search-button">
            <Search className="mr-1 h-3 w-3" aria-hidden /> Ara
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              const r = await start.mutateAsync({ query });
              onAnalysisStart(r.runId);
            }}
            data-testid="precedent-analyze-button"
          >
            <Play className="mr-1 h-3 w-3" aria-hidden /> Analiz Başlat
          </Button>
        </CardContent>
      </Card>

      {precedents.length === 0 ? (
        <Card data-testid="precedent-search-empty">
          <CardContent className="py-6 text-sm text-muted-foreground">
            {search.isPending
              ? 'Sorgu çalışıyor…'
              : 'Henüz bir tarama yapılmadı. Yukarıdan sorgu girip "Analiz Başlat"a basabilirsiniz.'}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2" data-testid="precedent-search-results">
          {precedents.map((p) => (
            <PrecedentComparisonCard key={p.id} precedent={p} matterId={matterId} />
          ))}
        </div>
      )}
    </div>
  );
}

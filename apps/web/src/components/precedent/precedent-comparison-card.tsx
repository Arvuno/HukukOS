'use client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ExternalLink } from 'lucide-react';
import { PrecedentRelevanceMeter, type RelevanceBreakdownT } from './precedent-relevance-meter';
import { SourceFeedbackBar } from './source-feedback-bar';
import { AttachToMatterButton } from './attach-to-matter-button';
import { usePrecedentFeedback } from '@/lib/hooks/precedent-hooks';
import { useAttachPrecedent } from '@/lib/hooks/precedent-hooks';
import { useAttachedPrecedents } from '@/lib/hooks/precedent-hooks';
import type { AnalyzedPrecedentT } from '@/lib/api/schemas/precedent';

interface Props {
  precedent: AnalyzedPrecedentT;
  matterId: string;
}

function MetadataField({ label, value }: { label: string; value: string | null | undefined }) {
  const missing = value === null || value === undefined || value === '';
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="font-mono text-xs">
        {missing
          ? <span className="rounded bg-muted px-1 text-muted-foreground" data-testid="metadata-unavailable">metadata unavailable</span>
          : value}
      </dd>
    </div>
  );
}

export function PrecedentComparisonCard({ precedent, matterId }: Props) {
  const attached = useAttachedPrecedents(matterId);
  const isAttached = !!attached.data?.some((a) => a.precedentId === precedent.id);
  const attach = useAttachPrecedent(matterId);
  const feedback = usePrecedentFeedback(matterId, precedent.id);

  return (
    <Card data-testid={`precedent-card-${precedent.id}`} className="space-y-3 p-3">
      <CardHeader className="space-y-1 p-0">
        <CardTitle className="text-sm font-medium">{precedent.title}</CardTitle>
        <CardDescription className="text-xs">{precedent.topic}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 p-0">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <MetadataField label="Mahkeme" value={precedent.court} />
          <MetadataField label="Daire" value={precedent.chamber} />
          <MetadataField label="Karar No" value={precedent.decisionNumber} />
          <MetadataField label="Esas No" value={precedent.caseNumber} />
        </dl>
        <div className="text-xs text-muted-foreground">Karar tarihi: {precedent.decisionDate}</div>
        <PrecedentRelevanceMeter score={precedent.relevanceScore} breakdown={precedent.relevanceBreakdown as RelevanceBreakdownT} />
        {precedent.cautionFlags.length > 0 && (
          <div className="flex flex-wrap gap-1" data-testid="caution-flags">
            {precedent.cautionFlags.map((f) => (
              <Badge key={f} variant="outline" className="text-[10px]">{f}</Badge>
            ))}
          </div>
        )}
        <div>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Özet</p>
          <p className="text-sm">{precedent.summary}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Eşleşen Olaylar</p>
          {precedent.matchedFacts.length === 0
            ? <p className="text-xs italic text-muted-foreground">Doğrudan olay örtüşmesi yoktur.</p>
            : (
              <ul className="list-disc pl-4 text-xs">
                {precedent.matchedFacts.map((f, i) => <li key={i}>{f.text} (skor: {f.overlapScore.toFixed(2)})</li>)}
              </ul>
            )}
        </div>
        {precedent.differences.length > 0 && (
          <div>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Farklılıklar</p>
            <ul className="list-disc pl-4 text-xs">
              {precedent.differences.map((f, i) => <li key={i}>{f.text}</li>)}
            </ul>
          </div>
        )}
        <blockquote className="border-l-2 border-primary/40 pl-3 font-serif text-xs text-foreground/90">
          {precedent.narrativeExplanation}
        </blockquote>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {precedent.sourceUrl && (
              <Button asChild size="sm" variant="ghost">
                <a href={precedent.sourceUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-1 h-3 w-3" aria-hidden /> Kaynağı aç
                </a>
              </Button>
            )}
            <AttachToMatterButton
              matterId={matterId}
              precedentId={precedent.id}
              isAttached={isAttached}
              onAttach={(note) => attach.mutate({ precedentId: precedent.id, note })}
            />
          </div>
          <SourceFeedbackBar
            matterId={matterId}
            precedentId={precedent.id}
            onFeedback={(useful, note) => feedback.mutate({ useful, note })}
          />
        </div>
      </CardContent>
    </Card>
  );
}

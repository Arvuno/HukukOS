'use client';

import { ExternalLink, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfidencePill } from './confidence-pill';
import { SourceBadge } from './source-badge';
import type { SourceType } from './source-badge';
import { cn } from '@/lib/utils';
import type { CitationT } from '@/lib/api/schemas/citation';

interface Props {
  citation: CitationT;
  onJumpToDocument?: (anchor: string) => void;
  active?: boolean;
  showScore?: boolean;
  score?: number;
  sourceType?: SourceType;
}

function scoreToTier(score: number): 'high' | 'medium' | 'low' {
  if (score >= 0.75) return 'high';
  if (score >= 0.45) return 'medium';
  return 'low';
}

function inferSourceType(citation: CitationT): SourceType {
  const ref = `${citation.reference} ${citation.sourceTitle}`.toLowerCase();
  if (ref.includes('yargıtay') || ref.includes('danıştay') || ref.includes('mahkeme') || ref.includes('içtihat')) return 'precedent';
  if (ref.includes('delil') || ref.includes('ek ') || ref.includes('ek-') || ref.includes('ihtarname') || ref.includes('sözleşme') || ref.includes('dekont')) return 'evidence';
  if (ref.includes('şablon') || ref.includes('template') || ref.includes('kural')) return 'template';
  if (ref.includes('sayılı') || ref.includes('tbk') || ref.includes('cmk') || ref.includes('hmk') || ref.includes('kanun')) return 'official';
  return 'official';
}

export function CitationCard({ citation, onJumpToDocument, active, showScore, score, sourceType }: Props) {
  const resolvedSourceType = sourceType ?? inferSourceType(citation);

  return (
    <article
      data-testid={`citation-${citation.id}`}
      data-active={active}
      className={cn(
        'rounded-[1.1rem] border bg-background/95 p-4 transition-all',
        active ? 'border-primary/35 bg-primary/[0.04] shadow-[0_12px_30px_-22px_rgba(25,38,64,0.45)]' : 'border-border/80 hover:border-primary/20 hover:bg-card',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="font-mono text-[11px] tracking-wide text-muted-foreground">{citation.reference}</p>
          <SourceBadge type={resolvedSourceType} />
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          {showScore && typeof score === 'number' && (
            <span
              data-testid={`citation-score-${citation.id}`}
              className="font-mono text-[10px] text-muted-foreground"
            >
              {(score * 100).toFixed(0)}%
            </span>
          )}
          <ConfidencePill confidence={citation.confidence} />
        </div>
      </div>
      <blockquote className="mt-3 border-l-2 border-primary/25 pl-3 font-serif text-[15px] leading-relaxed text-foreground/88">
        {citation.excerpt}
      </blockquote>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {citation.documentAnchor && onJumpToDocument && (
          <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={() => onJumpToDocument(citation.documentAnchor!)}>
            <FileText className="mr-1 h-3 w-3" aria-hidden /> Belgeye git
          </Button>
        )}
        {citation.url && (
          <Button asChild size="sm" variant="ghost" className="h-7 text-xs">
            <a href={citation.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-1 h-3 w-3" aria-hidden /> Kaynağı aç
            </a>
          </Button>
        )}
      </div>
    </article>
  );
}

export { scoreToTier };

'use client';

import { ExternalLink, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfidencePill } from './confidence-pill';
import { cn } from '@/lib/utils';
import type { CitationT } from '@/lib/api/schemas/citation';

interface Props {
  citation: CitationT;
  onJumpToDocument?: (anchor: string) => void;
  active?: boolean;
}

export function CitationCard({ citation, onJumpToDocument, active }: Props) {
  return (
    <article
      data-testid={`citation-${citation.id}`}
      data-active={active}
      className={cn(
        'rounded-md border border-border bg-background p-3 transition-colors',
        active && 'border-primary/40 bg-primary/5',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-mono text-[11px] text-muted-foreground">{citation.reference}</p>
        <ConfidencePill confidence={citation.confidence} />
      </div>
      <blockquote className="mt-2 border-l-2 border-primary/40 pl-3 font-serif text-sm text-foreground/90">
        {citation.excerpt}
      </blockquote>
      <div className="mt-3 flex items-center gap-2">
        {citation.documentAnchor && onJumpToDocument && (
          <Button size="sm" variant="secondary" onClick={() => onJumpToDocument(citation.documentAnchor!)}>
            <FileText className="mr-1 h-3 w-3" aria-hidden /> Belgeye git
          </Button>
        )}
        {citation.url && (
          <Button asChild size="sm" variant="ghost">
            <a href={citation.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-1 h-3 w-3" aria-hidden /> Kaynağı aç
            </a>
          </Button>
        )}
      </div>
    </article>
  );
}

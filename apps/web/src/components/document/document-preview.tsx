'use client';

import { useRef, useState, useCallback } from 'react';
import { Badge } from '@/components/ui/badge';
import { DocumentMarginalia } from './document-marginalia';
import type { DocumentT } from '@/lib/api/schemas/document';

interface Props {
  document: DocumentT;
  onCitationActivate?: (citationId: string) => void;
}

export function DocumentPreview({ document }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [, setActive] = useState<string | undefined>();

  const handleAnchorClick = useCallback((anchor: string) => {
    const target = containerRef.current?.querySelector(anchor);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setActive(anchor);
    }
  }, []);

  const enhanced = enhanceBodyWithChips(document.body);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_220px]">
      <div ref={containerRef} className="rounded-md border border-border bg-background p-8">
        <div className="mb-4 flex items-center gap-2">
          <Badge variant="outline" className="font-mono">v{document.version}</Badge>
          <Badge>{document.status}</Badge>
          <Badge variant="secondary">Taslak — inceleme gerektirir</Badge>
        </div>
        <div className="prose prose-slate max-w-none font-serif" dangerouslySetInnerHTML={{ __html: enhanced }} />
      </div>
      <DocumentMarginalia items={document.marginalia} onAnchorClick={handleAnchorClick} />
    </div>
  );
}

function enhanceBodyWithChips(html: string): string {
  // Match <a href="#cit_N">[N]</a> → inline button with chip styles + delegated click
  return html.replace(/<a href="#(cit_\d+)">\[(\d+)\]<\/a>/g, (_m, id: string, n: string) => {
    return `<span data-citation-anchor="${id}"><button type="button" data-citation-chip data-citation-id="${id}" style="display:inline-flex;height:1.25rem;min-width:1.25rem;align-items:center;justify-content:center;border-radius:9999px;background:rgb(0 0 0 / 0.06);padding:0 .375rem;font-family:ui-monospace,monospace;font-size:10px;font-weight:600;color:inherit;border:0;cursor:pointer;margin:0 .125rem">[${n}]</button></span>`;
  });
}

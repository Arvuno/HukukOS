'use client';

import { useRef, useState, useCallback } from 'react';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Scale, ShieldCheck } from 'lucide-react';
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
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-warning/20 bg-warning/5 px-4 py-3">
          <AlertTriangle className="h-4 w-4 flex-shrink-0 text-warning" aria-hidden />
          <p className="font-sans text-xs text-warning">
            Taslak — inceleme gerektirir. Bu belge hukuki tavsiye değildir.
          </p>
        </div>
        <div className="surface-panel overflow-hidden">
          <div className="legal-grid border-b border-border/60 bg-muted/30 px-5 py-4 md:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Belge önizlemesi</p>
                <h2 className="mt-1 font-serif text-2xl font-semibold">{document.title}</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="font-mono text-[10px]">v{document.version}</Badge>
                <Badge variant="secondary" className="text-[10px]">{document.status}</Badge>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="legal-kicker"><ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Kaynak doğrulaması açık</span>
              <span className="legal-kicker"><Scale className="h-3.5 w-3.5" aria-hidden /> Avukat incelemesine uygun</span>
            </div>
          </div>
          <div ref={containerRef} className="bg-background px-5 py-6 md:px-10 md:py-10">
            <div className="prose prose-slate max-w-none font-serif text-base leading-relaxed" dangerouslySetInnerHTML={{ __html: enhanced }} />
          </div>
        </div>
      </div>
      <DocumentMarginalia items={document.marginalia} onAnchorClick={handleAnchorClick} />
    </div>
  );
}

function enhanceBodyWithChips(html: string): string {
  return html.replace(/<a href="#(cit_\d+)">\[(\d+)\]<\/a>/g, (_m, id: string, n: string) => {
    return `<span data-citation-anchor="${id}"><button type="button" data-citation-chip data-citation-id="${id}" style="display:inline-flex;height:1.25rem;min-width:1.25rem;align-items:center;justify-content:center;border-radius:9999px;background:hsl(var(--primary) / 0.08);padding:0 .375rem;font-family:ui-monospace,monospace;font-size:10px;font-weight:600;color:hsl(var(--primary));border:0;cursor:pointer;margin:0 .125rem;transition:background .15s">[${n}]</button></span>`;
  });
}

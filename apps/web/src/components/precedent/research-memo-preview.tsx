'use client';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ResearchMemoT } from '@/lib/api/schemas/precedent';

interface Props {
  memo: ResearchMemoT | null;
  matterId: string;
}

export function ResearchMemoPreview({ memo }: Props) {
  if (!memo || memo.sections.length === 0) {
    return (
      <Card data-testid="research-memo-empty">
        <CardContent className="py-6 text-sm text-muted-foreground">
          Araştırma notu henüz üretilmedi.
        </CardContent>
      </Card>
    );
  }
  return (
    <article data-testid="research-memo" className="space-y-3">
      <header>
        <h2 className="text-lg font-medium" data-testid="research-memo-title">{memo.title}</h2>
        <p className="text-xs text-muted-foreground">
          Üretim: {memo.generatedAt} · Güven: {Math.round(memo.agentConfidence * 100)}%
        </p>
      </header>
      {memo.sections.map((s) => (
        <Section key={s.title} title={s.title} body={s.body} citedPrecedentIds={s.citedPrecedentIds} />
      ))}
    </article>
  );
}

function Section({ title, body, citedPrecedentIds }: { title: string; body: string; citedPrecedentIds: string[] }) {
  const [open, setOpen] = useState(true);
  return (
    <Card data-testid={`memo-section-${title}`}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm">{title}</CardTitle>
        <Button size="sm" variant="ghost" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Daralt' : 'Genişlet'}>
          {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        </Button>
      </CardHeader>
      {open && (
        <CardContent>
          <p className="whitespace-pre-wrap text-sm">{body}</p>
          {citedPrecedentIds.length > 0 && (
            <p className="mt-2 text-[10px] text-muted-foreground" data-testid="memo-citations">
              Atıflar: {citedPrecedentIds.join(', ')}
            </p>
          )}
        </CardContent>
      )}
    </Card>
  );
}

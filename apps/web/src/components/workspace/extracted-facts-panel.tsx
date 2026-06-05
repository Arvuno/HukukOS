'use client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { IntakeExtraction } from '@/lib/agent/types';

export function ExtractedFactsPanel({ extraction }: { extraction: IntakeExtraction | null }) {
  if (!extraction) {
    return (
      <p
        data-testid="extracted-empty"
        className="text-sm text-muted-foreground"
      >
        Henüz çıkarım yapılmadı.
      </p>
    );
  }
  return (
    <div
      data-testid="extracted-facts-panel"
      className="grid gap-3 md:grid-cols-3"
    >
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Olaylar</CardDescription>
          <CardTitle className="text-sm">{extraction.facts.length} madde</CardTitle>
        </CardHeader>
        <CardContent>
          {extraction.facts.length === 0 ? (
            <p className="text-xs text-muted-foreground">Henüz olay çıkarılmadı.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {extraction.facts.map((f, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span
                    className="mt-1 inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full bg-primary"
                    aria-hidden
                  />
                  <span className="flex-1">{f.summary}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Taraflar</CardDescription>
          <CardTitle className="text-sm">{extraction.parties.length} kişi</CardTitle>
        </CardHeader>
        <CardContent>
          {extraction.parties.length === 0 ? (
            <p className="text-xs text-muted-foreground">Henüz taraf tespit edilmedi.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {extraction.parties.map((p, i) => (
                <li key={i} className="flex items-center justify-between">
                  <span>{p.name}</span>
                  <Badge variant="outline" className="text-[10px]">
                    {p.role}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Deliller</CardDescription>
          <CardTitle className="text-sm">{extraction.evidence.length} öğe</CardTitle>
        </CardHeader>
        <CardContent>
          {extraction.evidence.length === 0 ? (
            <p className="text-xs text-muted-foreground">Henüz delil listelenmedi.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {extraction.evidence.map((e, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Badge variant="secondary" className="text-[10px]">
                    {e.kind}
                  </Badge>
                  <span className="flex-1">{e.description}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

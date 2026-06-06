'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfidencePill } from '@/components/citations';
import { Button } from '@/components/ui/button';
import { useMode } from '@/lib/mode';
import type { ClassificationSuggestion } from '@/lib/agent/extract-classify';

interface Props {
  suggestion: ClassificationSuggestion;
  onContinue?: () => void;
}

const kindLabels: Record<string, string> = {
  court: 'Mahkeme',
  commission: 'Kurul / Komisyon',
  authority: 'İdari makam',
  arbitration: 'Tahkim',
};

export function AuthorityRouterPanel({ suggestion, onContinue }: Props) {
  const { isLawyer } = useMode();

  if (suggestion.authorities.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Önerilen başvuru yeri</CardTitle>
          <CardDescription>Henüz bir öneri yok. Sınıflandırma adımı tamamlandığında burada görünecek.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  // Citizen view: a single, big recommendation.
  if (!isLawyer) {
    const top = suggestion.authorities[0]!;
    return (
      <Card data-testid="authority-router-citizen" className="border-primary/30 bg-primary/5">
        <CardHeader>
          <CardTitle className="text-base">Önerilen başvuru yeri</CardTitle>
          <CardDescription>
            <span className="font-serif text-lg font-semibold text-foreground">{top.name}</span>
            <span className="ml-2 text-xs text-muted-foreground">({kindLabels[top.kind] ?? top.kind})</span>
          </CardDescription>
        </CardHeader>
        {top.rationale && (
          <CardContent>
            <p className="text-sm text-muted-foreground">{top.rationale}</p>
            {onContinue && (
              <Button className="mt-3" onClick={onContinue}>
                Bu yere devam et
              </Button>
            )}
          </CardContent>
        )}
      </Card>
    );
  }

  // Lawyer view: ranked table with confidence per authority.
  return (
    <Card data-testid="authority-router-lawyer">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Başvuru mercileri</CardTitle>
        <CardDescription className="flex items-center gap-2">
          Motor skoru: <ConfidencePill confidence={confidenceToTier(suggestion.agentConfidence ?? 0.5)} />
          {suggestion.primaryDomain && (
            <span className="font-mono text-[11px] text-muted-foreground">· alan: {suggestion.primaryDomain}</span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <table className="w-full font-sans text-sm">
          <thead className="text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="pb-2 text-left font-medium">Mercî</th>
              <th className="pb-2 text-left font-medium">Tür</th>
              <th className="pb-2 text-left font-medium">Güven</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {suggestion.authorities.map((a, i) => (
              <tr key={`${a.name}-${i}`} data-testid={`authority-row-${i}`}>
                <td className="py-2 pr-2 align-top">
                  <p className="font-serif font-medium">{a.name}</p>
                  {a.rationale && <p className="mt-0.5 text-xs text-muted-foreground">{a.rationale}</p>}
                </td>
                <td className="py-2 pr-2 align-top text-muted-foreground">{kindLabels[a.kind] ?? a.kind}</td>
                <td className="py-2 align-top">
                  <ConfidencePill confidence={confidenceToTier(a.confidence)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function confidenceToTier(c: number): 'high' | 'medium' | 'low' {
  if (c >= 0.75) return 'high';
  if (c >= 0.45) return 'medium';
  return 'low';
}

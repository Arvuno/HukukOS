'use client';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

export interface RelevanceBreakdownT {
  relevance: number;
  authority: number;
  freshness: number;
  overlap: number;
}

interface Props {
  score: number;
  breakdown: RelevanceBreakdownT;
  className?: string;
}

function tier(score: number): { label: string; variant: 'high' | 'medium' | 'low' | 'limited' } {
  if (score >= 0.75) return { label: 'Yüksek ilgi', variant: 'high' };
  if (score >= 0.45) return { label: 'Orta ilgi', variant: 'medium' };
  if (score >= 0.30) return { label: 'Düşük ilgi', variant: 'low' };
  return { label: 'Sınırlı ilgi', variant: 'limited' };
}

export function PrecedentRelevanceMeter({ score, breakdown, className }: Props) {
  const t = tier(score);
  const pct = Math.round(score * 100);
  return (
    <Card data-testid="relevance-meter" className={cn('p-3', className)}>
      <CardContent className="space-y-2 p-0">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono text-muted-foreground" data-testid="relevance-meter-score">
            {pct}%
          </span>
          <span
            data-testid="relevance-meter-label"
            className={cn(
              'rounded px-2 py-0.5 text-[10px] uppercase tracking-wide',
              t.variant === 'high' && 'bg-green-100 text-green-900',
              t.variant === 'medium' && 'bg-blue-100 text-blue-900',
              t.variant === 'low' && 'bg-amber-100 text-amber-900',
              t.variant === 'limited' && 'bg-red-100 text-red-900',
            )}
          >
            {t.label}
          </span>
        </div>
        <Progress value={pct} aria-label="relevance" />
        <dl className="grid grid-cols-4 gap-2 text-[10px] text-muted-foreground">
          <div><dt>ilgi</dt><dd className="font-mono">{Math.round(breakdown.relevance * 100)}%</dd></div>
          <div><dt>otorite</dt><dd className="font-mono">{Math.round(breakdown.authority * 100)}%</dd></div>
          <div><dt>tazelik</dt><dd className="font-mono">{Math.round(breakdown.freshness * 100)}%</dd></div>
          <div><dt>örtüşme</dt><dd className="font-mono">{Math.round(breakdown.overlap * 100)}%</dd></div>
        </dl>
      </CardContent>
    </Card>
  );
}

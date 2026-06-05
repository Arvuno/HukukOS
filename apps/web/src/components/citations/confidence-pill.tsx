import { cn } from '@/lib/utils';
import type { ConfidenceT } from '@/lib/api/schemas/citation';

const styles: Record<ConfidenceT, string> = {
  high: 'bg-success/10 text-success',
  medium: 'bg-warning/10 text-warning',
  low: 'bg-muted text-muted-foreground',
};

const labels: Record<ConfidenceT, string> = {
  high: 'Yüksek',
  medium: 'Orta',
  low: 'Düşük',
};

export function ConfidencePill({ confidence }: { confidence: ConfidenceT }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-sans text-[10px] font-medium', styles[confidence])}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" /> {labels[confidence]}
    </span>
  );
}

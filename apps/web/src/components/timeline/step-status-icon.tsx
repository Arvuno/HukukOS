import { AlertCircle, CheckCircle2, CircleDashed, Loader2, UserCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { StepStatusT } from '@/lib/api/schemas/agent-run';

const styles: Record<StepStatusT, { color: string; bg: string }> = {
  pending: { color: 'text-muted-foreground', bg: 'bg-muted' },
  running: { color: 'text-primary', bg: 'bg-primary/10' },
  complete: { color: 'text-success', bg: 'bg-success/10' },
  needs_input: { color: 'text-warning', bg: 'bg-warning/10' },
  error: { color: 'text-destructive', bg: 'bg-destructive/10' },
};

export function StepStatusIcon({ status }: { status: StepStatusT }) {
  const s = styles[status];
  if (status === 'running') return <Loader2 className={cn('h-4 w-4 animate-spin', s.color)} aria-label="Çalışıyor" />;
  if (status === 'complete') return <CheckCircle2 className={cn('h-4 w-4', s.color)} aria-label="Tamamlandı" />;
  if (status === 'needs_input') return <UserCheck className={cn('h-4 w-4', s.color)} aria-label="Onayınız bekleniyor" />;
  if (status === 'error') return <AlertCircle className={cn('h-4 w-4', s.color)} aria-label="Hata" />;
  return <CircleDashed className={cn('h-4 w-4', s.color)} aria-label="Bekliyor" />;
}

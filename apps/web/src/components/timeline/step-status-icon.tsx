import { AlertCircle, CheckCircle2, CircleDashed, Loader2, UserCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { StepStatusT } from '@/lib/api/schemas/agent-run';

// Engine-aligned step statuses. Mapping: 'succeeded' (was 'complete'),
// 'awaiting_user' (was 'needs_input'), 'failed' (was 'error').
const styles: Record<StepStatusT, { color: string; bg: string }> = {
  pending: { color: 'text-muted-foreground', bg: 'bg-muted' },
  running: { color: 'text-primary', bg: 'bg-primary/10' },
  succeeded: { color: 'text-success', bg: 'bg-success/10' },
  awaiting_user: { color: 'text-warning', bg: 'bg-warning/10' },
  awaiting_lawyer: { color: 'text-warning', bg: 'bg-warning/10' },
  failed: { color: 'text-destructive', bg: 'bg-destructive/10' },
  skipped: { color: 'text-muted-foreground', bg: 'bg-muted' },
};

export function StepStatusIcon({ status }: { status: StepStatusT }) {
  const s = styles[status];
  if (status === 'running') return <Loader2 className={cn('h-4 w-4 animate-spin', s.color)} aria-label="Çalışıyor" />;
  if (status === 'succeeded') return <CheckCircle2 className={cn('h-4 w-4', s.color)} aria-label="Tamamlandı" />;
  if (status === 'awaiting_user' || status === 'awaiting_lawyer') {
    return <UserCheck className={cn('h-4 w-4', s.color)} aria-label="Onayınız bekleniyor" />;
  }
  if (status === 'failed') return <AlertCircle className={cn('h-4 w-4', s.color)} aria-label="Hata" />;
  return <CircleDashed className={cn('h-4 w-4', s.color)} aria-label="Bekliyor" />;
}

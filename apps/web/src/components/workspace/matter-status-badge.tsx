'use client';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { MatterStatusT } from '@/lib/api/schemas/matter';

const STATUS_MAP: Record<MatterStatusT, { label: string; variant: string }> = {
  draft: { label: 'Taslak', variant: 'muted' },
  intake_in_progress: { label: 'Bilgi toplama', variant: 'info' },
  in_review: { label: 'İncelemede', variant: 'warning' },
  ready_to_file: { label: 'Dosyalanmaya hazır', variant: 'success' },
  filed: { label: 'Dosyalandı', variant: 'success' },
  closed: { label: 'Kapalı', variant: 'muted' },
};

export function MatterStatusBadge({ status, className }: { status: string; className?: string }) {
  const entry = (STATUS_MAP as Record<string, { label: string; variant: string }>)[status]
    ?? { label: status, variant: 'muted' };
  return (
    <Badge
      data-testid="matter-status-badge"
      data-variant={entry.variant}
      variant={entry.variant === 'muted'
        ? 'secondary'
        : (entry.variant as 'default' | 'destructive' | 'outline' | 'secondary')}
      className={cn('font-sans text-xs', className)}
    >
      {entry.label}
    </Badge>
  );
}

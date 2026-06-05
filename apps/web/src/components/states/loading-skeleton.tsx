import { cn } from '@/lib/utils';

interface Props {
  shape?: 'list' | 'detail' | 'workspace' | 'timeline';
  className?: string;
}

const LOADING_LABEL = 'Yükleniyor';

export function LoadingSkeleton({ shape = 'list', className }: Props) {
  if (shape === 'list') {
    return (
      <div role="status" aria-label={LOADING_LABEL} className={cn('space-y-3', className)}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse-soft rounded-md border bg-card" />
        ))}
      </div>
    );
  }
  if (shape === 'detail') {
    return (
      <div role="status" aria-label={LOADING_LABEL} className={cn('space-y-4', className)}>
        <div className="h-8 w-2/3 animate-pulse-soft rounded bg-muted" />
        <div className="h-4 w-1/3 animate-pulse-soft rounded bg-muted" />
        <div className="h-40 animate-pulse-soft rounded bg-muted" />
        <div className="h-4 w-full animate-pulse-soft rounded bg-muted" />
        <div className="h-4 w-5/6 animate-pulse-soft rounded bg-muted" />
      </div>
    );
  }
  if (shape === 'workspace') {
    return (
      <div role="status" aria-label={LOADING_LABEL} className={cn('grid grid-cols-12 gap-4', className)}>
        <div className="col-span-3 h-[60vh] animate-pulse-soft rounded bg-muted" />
        <div className="col-span-6 h-[60vh] animate-pulse-soft rounded bg-muted" />
        <div className="col-span-3 h-[60vh] animate-pulse-soft rounded bg-muted" />
      </div>
    );
  }
  // timeline
  return (
    <div role="status" aria-label={LOADING_LABEL} className={cn('flex gap-2', className)}>
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="h-9 w-24 animate-pulse-soft rounded-full bg-muted" />
      ))}
    </div>
  );
}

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
          <div
            key={i}
            className="surface-panel h-24 animate-shimmer overflow-hidden"
            style={{ animationDelay: `${i * 100}ms` }}
          />
        ))}
        <span className="sr-only">{LOADING_LABEL}</span>
      </div>
    );
  }
  if (shape === 'detail') {
    return (
      <div role="status" aria-label={LOADING_LABEL} className={cn('space-y-4', className)}>
        <div className="h-3 w-28 animate-shimmer rounded-full bg-muted" />
        <div className="h-10 w-2/3 animate-shimmer rounded-2xl bg-muted" style={{ animationDelay: '100ms' }} />
        <div className="h-5 w-1/3 animate-shimmer rounded-full bg-muted" style={{ animationDelay: '200ms' }} />
        <div className="surface-panel h-52 animate-shimmer bg-muted/60" style={{ animationDelay: '300ms' }} />
        <div className="space-y-2 rounded-[1.25rem] border border-border/60 bg-card/70 p-5">
          <div className="h-4 w-full animate-shimmer rounded-md bg-muted" style={{ animationDelay: '350ms' }} />
          <div className="h-4 w-5/6 animate-shimmer rounded-md bg-muted" style={{ animationDelay: '400ms' }} />
          <div className="h-4 w-3/4 animate-shimmer rounded-md bg-muted" style={{ animationDelay: '450ms' }} />
        </div>
        <span className="sr-only">{LOADING_LABEL}</span>
      </div>
    );
  }
  if (shape === 'workspace') {
    return (
      <div role="status" aria-label={LOADING_LABEL} className={cn('grid grid-cols-1 gap-4 xl:grid-cols-[280px_minmax(0,1fr)_320px]', className)}>
        <div className="surface-panel hidden h-[56vh] animate-shimmer bg-muted/60 md:block" />
        <div className="surface-panel h-[56vh] animate-shimmer bg-muted/60" style={{ animationDelay: '100ms' }} />
        <div className="surface-panel hidden h-[56vh] animate-shimmer bg-muted/60 xl:block" style={{ animationDelay: '200ms' }} />
        <span className="sr-only">{LOADING_LABEL}</span>
      </div>
    );
  }
  return (
    <div role="status" aria-label={LOADING_LABEL} className={cn('space-y-2', className)}>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-12 animate-shimmer rounded-xl bg-muted" style={{ animationDelay: `${i * 80}ms` }} />
      ))}
      <span className="sr-only">{LOADING_LABEL}</span>
    </div>
  );
}

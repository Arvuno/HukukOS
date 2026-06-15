import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props {
  code?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({ code, message, onRetry, className }: Props) {
  return (
    <div role="alert" className={cn('surface-panel flex flex-col items-center gap-4 px-6 py-14 text-center', className)}>
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-destructive/20 bg-destructive/8 text-destructive">
        <AlertCircle className="h-7 w-7" aria-hidden />
      </div>
      <div className="space-y-2">
        <p className="eyebrow text-destructive/70">İşlem tamamlanamadı</p>
        {code && <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-muted-foreground">{code}</p>}
      </div>
      <p className="max-w-md text-sm leading-relaxed text-foreground">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-1">
          Tekrar dene
        </Button>
      )}
    </div>
  );
}

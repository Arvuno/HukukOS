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
    <div role="alert" className={cn('flex flex-col items-center gap-3 px-6 py-12 text-center', className)}>
      <div className="rounded-full bg-destructive/10 p-3 text-destructive">
        <AlertCircle className="h-8 w-8" aria-hidden />
      </div>
      {code && <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">{code}</p>}
      <p className="max-w-md text-sm text-foreground">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Tekrar dene
        </Button>
      )}
    </div>
  );
}

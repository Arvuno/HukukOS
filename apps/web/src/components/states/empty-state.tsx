import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  icon?: ReactNode;
  title: string;
  description?: string;
  cta?: ReactNode;
  className?: string;
}

export function EmptyState({ icon = <Inbox className="h-7 w-7" aria-hidden />, title, description, cta, className }: Props) {
  return (
    <div className={cn('surface-panel flex flex-col items-center justify-center gap-4 px-6 py-14 text-center', className)}>
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border/70 bg-muted/55 text-muted-foreground/70">
        {icon}
      </div>
      <div className="space-y-2">
        <p className="eyebrow">Bekleyen çalışma alanı</p>
        <h3 className="font-serif text-xl font-medium">{title}</h3>
      </div>
      {description && <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{description}</p>}
      {cta && <div className="mt-3">{cta}</div>}
    </div>
  );
}

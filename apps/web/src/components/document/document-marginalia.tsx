import { AlertTriangle, MessageSquare, PenLine, BookMarked } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MarginaliumT } from '@/lib/api/schemas/document';

const iconFor: Record<MarginaliumT['type'], React.ComponentType<{ className?: string }>> = {
  comment: MessageSquare,
  source: BookMarked,
  warning: AlertTriangle,
  edit: PenLine,
};

const typeStyles: Record<MarginaliumT['type'], string> = {
  comment: 'text-muted-foreground hover:bg-muted',
  source: 'text-primary hover:bg-primary/5',
  warning: 'text-warning hover:bg-warning/5',
  edit: 'text-muted-foreground hover:bg-muted',
};

export function DocumentMarginalia({ items, onAnchorClick }: { items: MarginaliumT[]; onAnchorClick?: (anchor: string) => void }) {
  if (items.length === 0) return null;
  return (
    <div className="surface-panel h-fit p-4">
      <p className="mb-1 eyebrow">Kenar notları</p>
      <p className="mb-4 text-sm text-muted-foreground">
        Belge içindeki kritik uyarılar, düzenleme notları ve kaynak atıfları.
      </p>
      <ol className="space-y-2">
        {items.map((m) => {
          const Icon = iconFor[m.type];
          return (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => onAnchorClick?.(m.anchor)}
                className={cn(
                  'flex w-full items-start gap-2.5 rounded-xl border border-border/80 bg-background p-3 text-left font-sans text-xs transition-colors',
                  typeStyles[m.type],
                )}
              >
                <Icon className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" aria-hidden />
                <span className="flex-1 leading-relaxed">{m.body}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

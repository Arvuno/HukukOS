import { AlertTriangle, MessageSquare, PenLine, BookMarked } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MarginaliumT } from '@/lib/api/schemas/document';

const iconFor: Record<MarginaliumT['type'], React.ComponentType<{ className?: string }>> = {
  comment: MessageSquare,
  source: BookMarked,
  warning: AlertTriangle,
  edit: PenLine,
};

export function DocumentMarginalia({ items, onAnchorClick }: { items: MarginaliumT[]; onAnchorClick?: (anchor: string) => void }) {
  if (items.length === 0) return null;
  return (
    <ol className="space-y-2">
      {items.map((m) => {
        const Icon = iconFor[m.type];
        return (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => onAnchorClick?.(m.anchor)}
              className={cn(
                'flex w-full items-start gap-2 rounded-md border border-border bg-background p-2 text-left font-sans text-xs hover:bg-muted',
              )}
            >
              <Icon className="mt-0.5 h-3.5 w-3.5 text-muted-foreground" aria-hidden />
              <span className="flex-1">{m.body}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

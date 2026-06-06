'use client';

import { useState } from 'react';
import { Check, Square } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { EvidenceChecklistItem } from '@/lib/agent/extract-classify';

interface Props {
  items: EvidenceChecklistItem[];
  /** When provided, the panel becomes interactive (citizen checklist). */
  onToggle?: (index: number, checked: boolean) => void;
}

export function EvidenceChecklistPanel({ items, onToggle }: Props) {
  // Local state so the checklist is usable even without an onToggle prop
  // (preview, fixtures, or before wiring persistence).
  const [local, setLocal] = useState<Record<number, boolean>>({});
  if (items.length === 0) return null;

  return (
    <Card data-testid="evidence-checklist">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Toplanması gereken deliller</CardTitle>
        <CardDescription>Motor tarafından önerilen, önceliklendirilmiş liste.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2 font-sans text-sm">
          {items.map((it, i) => {
            const checked = onToggle ? false : Boolean(local[i]);
            return (
              <li key={`${it.label}-${i}`} className="flex items-start gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn(
                    'h-6 w-6 shrink-0 rounded border',
                    checked
                      ? 'border-primary/50 bg-primary/10 text-primary'
                      : 'border-border bg-background text-muted-foreground',
                  )}
                  onClick={() => {
                    const v = !checked;
                    if (!onToggle) setLocal((prev) => ({ ...prev, [i]: v }));
                    onToggle?.(i, v);
                  }}
                  aria-pressed={checked}
                  aria-label={it.label}
                  data-testid={`evidence-checkbox-${i}`}
                >
                  {checked ? <Check className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
                </Button>
                <div className="flex-1">
                  <p>{it.label}</p>
                  {it.rationale && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{it.rationale}</p>
                  )}
                </div>
                {it.priority >= 80 && (
                  <Badge variant="destructive" className="text-[10px] uppercase tracking-wide">
                    Yüksek öncelik
                  </Badge>
                )}
                {it.priority >= 50 && it.priority < 80 && (
                  <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
                    Öncelikli
                  </Badge>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

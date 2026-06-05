'use client';

import { useCallback } from 'react';
import { cn } from '@/lib/utils';

export function CitationChip({ id, onActivate }: { id: string; onActivate?: (id: string) => void }) {
  const handleClick = useCallback(() => onActivate?.(id), [id, onActivate]);
  return (
    <button
      type="button"
      data-citation-chip
      onClick={handleClick}
      className={cn(
        'mx-0.5 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-primary/10 px-1.5 font-mono text-[10px] font-semibold text-primary transition-colors hover:bg-primary/20',
      )}
    >
      {id.replace('cit_', '')}
    </button>
  );
}

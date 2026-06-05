'use client';

import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';

export function SearchTrigger() {
  const [shortcut, setShortcut] = useState('Ctrl K');
  useEffect(() => {
    const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
    setShortcut(isMac ? '⌘ K' : 'Ctrl K');
  }, []);

  return (
    <button
      type="button"
      onClick={() => alert('Arama v0.3\'te eklenecek.')}
      className="hidden h-9 w-72 items-center gap-2 rounded-md border border-border bg-muted/40 px-3 font-sans text-sm text-muted-foreground transition-colors hover:bg-muted md:flex"
      aria-label="Ara"
    >
      <Search className="h-4 w-4" aria-hidden />
      <span>İş, belge veya kaynak ara…</span>
      <span className="ml-auto rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-mono">{shortcut}</span>
    </button>
  );
}

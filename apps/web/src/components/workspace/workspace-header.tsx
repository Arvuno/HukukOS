'use client';

import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMatter } from '@/lib/hooks';
import { ModeToggle } from '@/components/app-shell/mode-toggle';
import { LegalMatterHeader } from './legal-matter-header';
import type { LegalMatterT } from '@/lib/api/schemas/matter';

export function WorkspaceHeader({ matterId }: { matterId: string }) {
  // useMatter is typed with the legacy MatterT projection for back-compat;
  // the API now returns LegalMatterT (per Task 1.2), so we cast here.
  const matter = useMatter(matterId);

  if (matter.isLoading) {
    return <div className="h-14 border-b border-border bg-background" />;
  }
  if (matter.isError || !matter.data) {
    return <div className="h-14 border-b border-border bg-background" />;
  }

  return (
    <div className="legal-grid flex h-auto items-center gap-3 border-b border-border/70 bg-background/90 px-4 py-4 md:px-6">
      <div className="min-w-0 flex-1">
        <LegalMatterHeader matter={matter.data as unknown as LegalMatterT} />
      </div>
      <div className="ml-auto flex items-center gap-2">
        <ModeToggle />
        <Button variant="ghost" size="icon" aria-label="Diğer">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

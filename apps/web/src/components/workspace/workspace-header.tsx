'use client';

import { MoreHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useMatter } from '@/lib/hooks';
import { ModeToggle } from '@/components/app-shell/mode-toggle';
import type { MatterStatusT } from '@/lib/api/schemas/matter';

const statusLabels: Record<MatterStatusT, string> = {
  draft: 'Taslak',
  intake_in_progress: 'Bilgi toplama',
  in_review: 'İncelemede',
  ready_to_file: 'Sunuma hazır',
  filed: 'Dosyalandı',
  closed: 'Kapalı',
};

export function WorkspaceHeader({ matterId }: { matterId: string }) {
  const matter = useMatter(matterId);

  if (matter.isLoading) {
    return <div className="h-14 border-b border-border bg-background" />;
  }
  if (matter.isError || !matter.data) {
    return <div className="h-14 border-b border-border bg-background" />;
  }

  return (
    <div className="flex h-14 items-center gap-3 border-b border-border bg-background px-4">
      <div className="min-w-0">
        <p className="truncate font-serif text-base font-semibold">{matter.data.title}</p>
        <p className="font-sans text-xs text-muted-foreground">{matter.data.workflowType}</p>
      </div>
      <Badge variant="outline">{statusLabels[matter.data.status]}</Badge>
      <div className="ml-auto flex items-center gap-2">
        <ModeToggle />
        <Button variant="ghost" size="icon" aria-label="Diğer">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

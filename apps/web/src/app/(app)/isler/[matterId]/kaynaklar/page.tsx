'use client';

import { use } from 'react';
import { CitationSidebar } from '@/components/citations';

export default function SourcesPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = use(params);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Kaynaklar</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">
          Bu işte kullanılan tüm mevzuat ve içtihat alıntıları.
        </p>
      </div>
      <div className="h-[calc(100vh-16rem)]">
        <CitationSidebar matterId={matterId} />
      </div>
    </div>
  );
}

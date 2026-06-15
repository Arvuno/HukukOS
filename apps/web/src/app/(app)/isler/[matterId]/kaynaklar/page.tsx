'use client';

import { use } from 'react';
import { CitationSidebar } from '@/components/citations';

export default function SourcesPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = use(params);
  return (
    <div className="space-y-4">
      <div className="surface-panel legal-grid px-5 py-5 md:px-7">
        <p className="eyebrow">Kaynak çalışma alanı</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight">Kaynaklar</h1>
        <p className="mt-2 max-w-2xl font-sans text-sm text-muted-foreground">
          Bu işte kullanılan tüm mevzuat ve içtihat alıntıları.
        </p>
      </div>
      <div className="h-[calc(100vh-16rem)] min-h-[40rem]">
        <CitationSidebar matterId={matterId} />
      </div>
    </div>
  );
}

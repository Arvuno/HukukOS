'use client';

import { use } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useDocument } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState } from '@/components/states';
import { DocumentPreview } from '@/components/document';
import { Button } from '@/components/ui/button';
import { Download, FileCheck2 } from 'lucide-react';
import { documents } from '@/lib/api';

export default function DocumentPage({ params }: { params: Promise<{ matterId: string; docId: string }> }) {
  const { docId } = use(params);
  const doc = useDocument(docId);
  const exportMut = useMutation({
    mutationFn: (format: 'docx' | 'pdf' | 'html') => documents.export(docId, { format }),
    onSuccess: (res) => toast.success('Dışa aktarım hazır', { description: res.url }),
  });

  if (doc.isLoading) return <LoadingSkeleton shape="detail" />;
  if (doc.isError || !doc.data) return <ErrorState code="NOT_FOUND" message="Belge bulunamadı." />;

  return (
    <div className="space-y-5">
      <div className="surface-panel legal-grid flex flex-wrap items-end justify-between gap-4 px-5 py-5 md:px-7">
        <div className="max-w-3xl">
          <p className="eyebrow">Belge çalışma alanı</p>
          <h1 className="mt-2 font-serif text-2xl font-semibold tracking-tight md:text-4xl">{doc.data.title}</h1>
          <p className="mt-2 font-sans text-xs text-muted-foreground">v{doc.data.version} · {new Date(doc.data.updatedAt).toLocaleString('tr-TR')}</p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/75 px-3 py-1 text-[11px] text-muted-foreground">
            <FileCheck2 className="h-3.5 w-3.5" aria-hidden />
            Belge kaynakları ve kenar notları ile birlikte incelenir.
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => exportMut.mutate('docx')} disabled={exportMut.isPending}>
            <Download className="mr-1 h-4 w-4" aria-hidden /> DOCX
          </Button>
          <Button size="sm" onClick={() => exportMut.mutate('pdf')} disabled={exportMut.isPending}>
            <Download className="mr-1 h-4 w-4" aria-hidden /> PDF
          </Button>
        </div>
      </div>
      <DocumentPreview document={doc.data} />
    </div>
  );
}

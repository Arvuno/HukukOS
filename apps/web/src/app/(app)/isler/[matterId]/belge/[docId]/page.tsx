'use client';

import { use } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useDocument } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState } from '@/components/states';
import { DocumentPreview } from '@/components/document';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight">{doc.data.title}</h1>
          <p className="font-sans text-xs text-muted-foreground">v{doc.data.version} · {new Date(doc.data.updatedAt).toLocaleString('tr-TR')}</p>
        </div>
        <div className="flex gap-2">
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

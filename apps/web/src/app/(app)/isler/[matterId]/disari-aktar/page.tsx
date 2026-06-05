'use client';

import { use, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, FileText } from 'lucide-react';
import { useDocumentsForMatter } from '@/lib/hooks';
import { documents } from '@/lib/api';
import { LoadingSkeleton, ErrorState, EmptyState, SuccessState } from '@/components/states';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function ExportPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = use(params);
  const docs = useDocumentsForMatter(matterId);
  const [exported, setExported] = useState<{ url: string; format: string } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [format, setFormat] = useState<'docx' | 'pdf' | 'html'>('docx');

  const exportMut = useMutation({
    mutationFn: () => documents.export(selected!, { format }),
    onSuccess: (res) => {
      setExported({ url: res.url, format: res.format });
      toast.success('Dışa aktarım hazır');
    },
  });

  if (docs.isLoading) return <LoadingSkeleton shape="detail" />;
  if (docs.isError) return <ErrorState code="FETCH_FAILED" message="Belgeler yüklenemedi." />;
  if (!docs.data || docs.data.length === 0) return <EmptyState title="Dışa aktarılacak belge yok" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Dışa aktar</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">Bir belge ve format seçin, dışa aktarın.</p>
      </div>

      {exported ? (
        <SuccessState
          title={`${exported.format.toUpperCase()} hazır`}
          description="İndirme bağlantısı 5 dakika geçerlidir."
          cta={
            <div className="flex gap-2">
              <Button asChild><a href={exported.url} download>İndir</a></Button>
              <Button variant="secondary" onClick={() => setExported(null)}>Yeni dışa aktarım</Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Belge seç</CardTitle>
              <CardDescription>Dışa aktarmak istediğiniz belge.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {docs.data.map((d) => (
                <button
                  type="button"
                  key={d.id}
                  onClick={() => setSelected(d.id)}
                  data-active={selected === d.id}
                  className="flex w-full items-center gap-2 rounded-md border border-border bg-background p-2 font-sans text-sm hover:bg-muted data-[active=true]:border-primary data-[active=true]:bg-primary/5"
                >
                  <FileText className="h-4 w-4" aria-hidden />
                  <span className="flex-1 truncate text-left">{d.title}</span>
                </button>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Format</CardTitle>
              <CardDescription>Sunum için format.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-2">
                {(['docx', 'pdf', 'html'] as const).map((f) => (
                  <button
                    type="button"
                    key={f}
                    onClick={() => setFormat(f)}
                    data-active={format === f}
                    className="rounded-md border border-border bg-background p-3 font-sans text-sm uppercase data-[active=true]:border-primary data-[active=true]:bg-primary/5"
                  >
                    {f}
                  </button>
                ))}
              </div>
              <Button className="mt-4 w-full" onClick={() => exportMut.mutate()} disabled={!selected || exportMut.isPending}>
                <Download className="mr-1 h-4 w-4" aria-hidden /> Dışa aktar
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

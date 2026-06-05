'use client';

import Link from 'next/link';
import { use } from 'react';
import { useMatter, useDocumentsForMatter, useCitationsForMatter, useAgentRunsForMatter } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FileText, Folder, History, Sparkles, ArrowRight } from 'lucide-react';
import { strings } from '@/lib/i18n/strings';
import { useMode } from '@/lib/mode';

export default function WorkspaceOverviewPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = use(params);
  const matter = useMatter(matterId);
  const docs = useDocumentsForMatter(matterId);
  const citations = useCitationsForMatter(matterId);
  const runs = useAgentRunsForMatter(matterId);
  const { isLawyer, isCitizen } = useMode();
  const copy = isLawyer ? strings.lawyer : strings.citizen;

  if (matter.isLoading) return <LoadingSkeleton shape="detail" />;
  if (matter.isError || !matter.data) return <ErrorState code="NOT_FOUND" message="İş bulunamadı." />;

  const m = matter.data;
  const activeRun = runs.data?.find((r) => r.status === 'running');
  const totalCitations = citations.data?.reduce((acc, g) => acc + g.citations.length, 0) ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Genel</h1>
        {m.summary && <p className="mt-2 max-w-2xl text-pretty text-muted-foreground">{m.summary}</p>}
      </div>

      {activeRun && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <div className="flex items-center gap-2 text-primary">
              <Sparkles className="h-4 w-4" aria-hidden />
              <CardTitle className="text-base">Ajan şu anda çalışıyor</CardTitle>
            </div>
            <Button asChild size="sm" variant="ghost">
              <Link href={`/isler/${m.id}/akis`}>Akışı aç <ArrowRight className="ml-1 h-3 w-3" aria-hidden /></Link>
            </Button>
          </CardHeader>
          <CardContent>
            <p className="font-sans text-sm">
              {activeRun.steps.filter((s) => s.status === 'complete').length} / {activeRun.steps.length} adım tamamlandı.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Belgeler</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl font-serif">
              <FileText className="h-5 w-5 text-muted-foreground" aria-hidden />
              {docs.data?.length ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {docs.data && docs.data.length > 0 ? (
              <ul className="space-y-1 font-sans text-sm">
                {docs.data.slice(0, 3).map((d) => (
                  <li key={d.id} className="flex items-center justify-between">
                    <Link href={`/isler/${m.id}/belge/${d.id}`} className="truncate hover:underline">{d.title}</Link>
                    <Badge variant="outline" className="font-mono text-[10px]">v{d.version}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Henüz belge yok" />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Alıntılar</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl font-serif">
              <Folder className="h-5 w-5 text-muted-foreground" aria-hidden />
              {totalCitations}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-sans text-sm text-muted-foreground">
              {citations.data && citations.data.length > 0
                ? `${citations.data.length} kaynaktan`
                : 'Henüz kaynak eklenmedi'}
            </p>
            <Button asChild size="sm" variant="ghost" className="mt-2">
              <Link href={`/isler/${m.id}/kaynaklar`}>Kaynaklar <ArrowRight className="ml-1 h-3 w-3" aria-hidden /></Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>İşlemler</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl font-serif">
              <History className="h-5 w-5 text-muted-foreground" aria-hidden />
              {runs.data?.length ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-sans text-sm text-muted-foreground">
              {isLawyer ? 'Avukat gözden geçirme modu' : isCitizen ? copy.whatYouNeedToPrepare : ''}
            </p>
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="mb-3 font-serif text-lg font-semibold">Taraflar</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {m.parties.map((p) => (
            <Card key={p.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{p.name}</CardTitle>
                <CardDescription>
                  {p.isOurClient ? 'Müvekkil' : 'Karşı taraf'} · {p.role}
                </CardDescription>
              </CardHeader>
              {p.contact && (
                <CardContent>
                  <p className="font-mono text-xs text-muted-foreground">{p.contact}</p>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

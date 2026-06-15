'use client';

import Link from 'next/link';
import { use } from 'react';
import { useMatter, useDocumentsForMatter, useCitationsForMatter, useAgentRunsForMatter } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FileText, Folder, History, ArrowRight, Scale, Sparkles } from 'lucide-react';
import { strings } from '@/lib/i18n/strings';
import { useMode } from '@/lib/mode';
import { deriveMatterUi } from '@/lib/matter/derive-ui';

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

  // Project the wire LegalMatterT into the flat UI view (parties, facts, summary).
  const m = deriveMatterUi(matter.data);
  const totalCitations = citations.data?.reduce((acc, g) => acc + g.citations.length, 0) ?? 0;

  return (
    <div className="space-y-6">
      <section className="surface-panel legal-grid overflow-hidden px-5 py-6 md:px-7">
        <div className="max-w-3xl">
          <p className="eyebrow">Dosya özeti</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight md:text-4xl">Dosyanın hukuki çerçevesi</h1>
          {m.summary && <p className="mt-3 max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground md:text-base">{m.summary}</p>}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <span className="legal-kicker"><Sparkles className="h-3.5 w-3.5" aria-hidden /> Ajan adımları izlenebilir</span>
          <span className="legal-kicker"><Scale className="h-3.5 w-3.5" aria-hidden /> Avukat müdahalesi açık</span>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="surface-panel shadow-none">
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
        <Card className="surface-panel shadow-none">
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
        <Card className="surface-panel shadow-none">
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
            <Card key={p.id} className="surface-panel shadow-none">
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

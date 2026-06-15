'use client';

import { useState } from 'react';
import { use } from 'react';
import { useAgentRunsForMatter, useAgentRun } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { TimelineStepList } from '@/components/timeline';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Scale, Sparkles } from 'lucide-react';

export default function AgentRunPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = use(params);
  const runs = useAgentRunsForMatter(matterId);
  // Pick the most recent active run (running / awaiting_*), or fall back to the first.
  const active = runs.data?.find(
    (r) => r.status === 'running' || r.status === 'awaiting_user' || r.status === 'awaiting_lawyer',
  ) ?? runs.data?.[0];
  const detail = useAgentRun(active?.id);
  const [selected, setSelected] = useState<string | undefined>();

  if (runs.isLoading) return <LoadingSkeleton shape="detail" />;
  if (runs.isError) return <ErrorState code="FETCH_FAILED" message="Ajan çalışmaları yüklenemedi." />;
  if (!detail.data) return <EmptyState title="Ajan çalışması yok" description="Bu iş için henüz bir ajan çalışması başlatılmadı." />;

  const run = detail.data;
  const selectedStep = run.steps.find((s) => s.id === selected) ?? run.steps.find((s) => s.status === 'running');
  const completedSteps = run.steps.filter((s) => s.status === 'succeeded').length;
  const progress = run.steps.length ? (completedSteps / run.steps.length) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="surface-panel legal-grid flex flex-wrap items-end justify-between gap-4 px-5 py-5 md:px-7">
        <div className="max-w-3xl">
          <p className="eyebrow">Ajan çalışma kaydı</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight">Ajan akışı</h1>
          <p className="mt-2 font-sans text-sm text-muted-foreground">
            Ajanın adım adım ne yaptığını buradan izleyebilirsiniz.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="legal-kicker"><Sparkles className="h-3.5 w-3.5" aria-hidden /> Neden önemli açıklamaları açık</span>
            <span className="legal-kicker"><Scale className="h-3.5 w-3.5" aria-hidden /> Avukat müdahalesi izlenebilir</span>
          </div>
        </div>
        <Badge variant="outline" className="font-mono">{run.id}</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card className="surface-panel shadow-none">
          <CardHeader>
            <CardTitle className="text-base">Adımlar</CardTitle>
            <CardDescription>Tamamlanmış, çalışan ve bekleyen adımlar.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-5 rounded-2xl border border-border/60 bg-muted/30 p-4">
              <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>Genel ilerleme</span>
                <span className="font-mono">{completedSteps}/{run.steps.length}</span>
              </div>
              <div className="relative overflow-hidden rounded-full">
                <Progress value={progress} className="h-2" />
                <span className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-progress-sheen" />
              </div>
            </div>
            <TimelineStepList steps={run.steps} activeId={selectedStep?.id} onSelect={setSelected} />
          </CardContent>
        </Card>

        <Card className="surface-panel shadow-none">
          <CardHeader>
            <CardTitle className="text-base">Adım detayı</CardTitle>
            <CardDescription>{selectedStep?.label ?? 'Detay görüntülemek için bir adım seçin'}</CardDescription>
          </CardHeader>
          <CardContent>
            {selectedStep ? (
              <div className="space-y-3 font-sans text-sm">
                {selectedStep.error && (
                  <p className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive">
                    {selectedStep.error}
                  </p>
                )}
                {selectedStep.warnings.length > 0 && (
                  <ul className="space-y-1 text-xs text-amber-700">
                    {selectedStep.warnings.map((w, i) => <li key={i}>· {w}</li>)}
                  </ul>
                )}
                {selectedStep.finishedAt && (
                  <p className="font-mono text-xs text-muted-foreground">
                    Bitti: {new Date(selectedStep.finishedAt).toLocaleString('tr-TR')}
                  </p>
                )}
                {!selectedStep.error && selectedStep.warnings.length === 0 && !selectedStep.finishedAt && (
                  <p className="text-muted-foreground">Bu adım için ek bilgi yok.</p>
                )}
              </div>
            ) : (
              <p className="font-sans text-sm text-muted-foreground">Henüz bir adım seçilmedi.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

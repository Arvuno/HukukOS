'use client';

import { useState } from 'react';
import { use } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAgentRunsForMatter, useAgentRun } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { TimelineStepList } from '@/components/timeline';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { agentRuns } from '@/lib/api';

export default function AgentRunPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = use(params);
  const runs = useAgentRunsForMatter(matterId);
  const active = runs.data?.find((r) => r.status === 'running') ?? runs.data?.[0];
  const detail = useAgentRun(active?.id);
  const [selected, setSelected] = useState<string | undefined>();
  const qc = useQueryClient();
  const advance = useMutation({
    mutationFn: ({ stepId, action }: { stepId: string; action: 'approve' | 'reject' | 'edit' | 'skip' }) =>
      agentRuns.advance(active!.id, { stepId, action }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agent-run', active!.id] });
      qc.invalidateQueries({ queryKey: ['agent-runs', 'matter', matterId] });
      toast.success('Adım güncellendi');
    },
  });

  if (runs.isLoading) return <LoadingSkeleton shape="detail" />;
  if (runs.isError) return <ErrorState code="FETCH_FAILED" message="Ajan çalışmaları yüklenemedi." />;
  if (!detail.data) return <EmptyState title="Ajan çalışması yok" description="Bu iş için henüz bir ajan çalışması başlatılmadı." />;

  const run = detail.data;
  const selectedStep = run.steps.find((s) => s.id === selected) ?? run.steps.find((s) => s.status === 'running');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">Ajan akışı</h1>
          <p className="mt-1 font-sans text-sm text-muted-foreground">
            Ajanın adım adım ne yaptığını buradan izleyebilirsiniz.
          </p>
        </div>
        <Badge variant="outline" className="font-mono">{run.id}</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Adımlar</CardTitle>
            <CardDescription>Tamamlanmış, çalışan ve bekleyen adımlar.</CardDescription>
          </CardHeader>
          <CardContent>
            <TimelineStepList steps={run.steps} activeId={selectedStep?.id} onSelect={setSelected} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Adım detayı</CardTitle>
            <CardDescription>{selectedStep?.name ?? 'Detay görüntülemek için bir adım seçin'}</CardDescription>
          </CardHeader>
          <CardContent>
            {selectedStep ? (
              <div className="space-y-3 font-sans text-sm">
                <p>{selectedStep.summary}</p>
                {selectedStep.tokenEstimate && (
                  <p className="font-mono text-xs text-muted-foreground">~{selectedStep.tokenEstimate} token</p>
                )}
                {selectedStep.toolCalls && selectedStep.toolCalls.length > 0 && (
                  <details>
                    <summary className="cursor-pointer text-xs text-muted-foreground">{selectedStep.toolCalls.length} araç çağrısı</summary>
                    <ul className="mt-2 space-y-1 font-mono text-xs">
                      {selectedStep.toolCalls.map((tc, i) => <li key={i}>· {tc.tool}</li>)}
                    </ul>
                  </details>
                )}
                {selectedStep.status === 'needs_input' && (
                  <div className="flex gap-2 pt-2">
                    <Button size="sm" onClick={() => advance.mutate({ stepId: selectedStep.id, action: 'approve' })}>Onayla</Button>
                    <Button size="sm" variant="secondary" onClick={() => advance.mutate({ stepId: selectedStep.id, action: 'skip' })}>Atla</Button>
                  </div>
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

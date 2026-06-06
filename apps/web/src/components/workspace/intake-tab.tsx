'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useMatter, useStartAgentRun, useAnswerMissing, useAgentRunStream, useAgentRun } from '@/lib/hooks';
import { agentRuns } from '@/lib/api';
import type { AgentRunT, AgentRunListT } from '@/lib/api/schemas/agent-run';
import type { LegalMatterT } from '@/lib/api/schemas/matter';
import type { IntakeExtraction, MissingQuestion } from '@/lib/agent/types';
import { IntakeComposer } from './intake-composer';
import { ExtractedFactsPanel } from './extracted-facts-panel';
import { MissingQuestionsPanel } from './missing-questions-panel';
import { AuthorityRouterPanel } from './authority-router-panel';
import { EvidenceChecklistPanel } from './evidence-checklist-panel';
import { RetrievalResultsPanel } from './retrieval-results-panel';
import { extractClassification, extractEvidenceChecklist } from '@/lib/agent/extract-classify';
import { useMode } from '@/lib/mode';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Sparkles, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface IntakeTabProps {
  matterId: string;
}

export function IntakeTab({ matterId }: IntakeTabProps) {
  const { isLawyer } = useMode();
  const matter = useMatter(matterId);
  const start = useStartAgentRun(matterId);
  void start; // reserved for "restart intake" CTA (post-MVP)
  const answer = useAnswerMissing(matterId);
  const [pinnedRunId, setPinnedRunId] = useState<string | null>(null);

  // List of agent runs for this matter — engine-shaped ({ items: AgentRunT[] }).
  const runs = useQuery<AgentRunListT>({
    queryKey: ['agent-runs', 'matter', matterId],
    queryFn: ({ signal }) => agentRuns.listForMatter(matterId, signal),
    enabled: Boolean(matterId),
  });

  // SSE stream: the hook has a no-op factory in tests.
  useAgentRunStream(pinnedRunId ?? undefined);

  // Active run: running OR awaiting_user OR awaiting_lawyer (engine-aligned).
  const active = useMemo(
    () => runs.data?.items.find(
      (r) => r.status === 'running' || r.status === 'awaiting_user' || r.status === 'awaiting_lawyer',
    ),
    [runs.data],
  );

  // When the composer reports a new run id, pin it for the stream.
  useEffect(() => {
    if (active) setPinnedRunId(active.id);
  }, [active?.id]);

  if (matter.isLoading || runs.isLoading) {
    return <div className="font-sans text-sm text-muted-foreground">Yükleniyor…</div>;
  }
  if (matter.isError || !matter.data) {
    return <div className="font-sans text-sm text-destructive">İş yüklenemedi.</div>;
  }

  // `useMatter` types as MatterT (legacy UI projection) but the wire shape is LegalMatterT.
  // We read the engine-aligned structuredDslJson directly.
  const m = matter.data as unknown as LegalMatterT;
  const dsl = (m.structuredDslJson ?? {}) as Record<string, unknown>;
  const extraction = (dsl.extraction as IntakeExtraction | undefined) ?? null;
  const questions = (dsl.questions as MissingQuestion[] | undefined) ?? [];
  const showComposer = !active && (runs.data?.items.length ?? 0) === 0;

  // Phase 3: classification, evidence, and retrieval projections from the run.
  const detail = useAgentRun(active?.id);
  const classification = extractClassification(detail.data);
  const evidence = extractEvidenceChecklist(detail.data);

  const stepsTotal = active?.steps.length ?? 0;
  const stepsDone = active?.steps.filter((s) => s.status === 'succeeded').length ?? 0;
  const progress = stepsTotal > 0 ? Math.round((stepsDone / stepsTotal) * 100) : 0;

  return (
    <div className="space-y-6" data-testid="intake-tab">
      {active && (
        <Card data-testid="intake-progress" className="border-primary/30 bg-primary/5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <div className="flex items-center gap-2 text-primary">
              <Sparkles className="h-4 w-4" aria-hidden />
              <CardTitle className="text-base">Ajan şu anda çalışıyor</CardTitle>
            </div>
            <span className="font-mono text-[10px] text-muted-foreground">{active.id}</span>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-2 font-sans text-sm">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              <span>{stepsDone} / {stepsTotal} adım tamamlandı</span>
              <span className={cn(
                'ml-auto rounded-full px-2 py-0.5 font-mono text-[10px] uppercase',
                active.status === 'awaiting_user' && 'bg-amber-100 text-amber-900',
                active.status === 'awaiting_lawyer' && 'bg-purple-100 text-purple-900',
                active.status === 'running' && 'bg-primary/10 text-primary',
              )}>
                {active.status}
              </span>
            </div>
            <Progress value={progress} aria-label="İlerleme" />
            {active.steps.length > 0 && (
              <ul className="space-y-1 font-sans text-xs">
                {active.steps.map((s) => (
                  <li key={s.id} className="flex items-center gap-2">
                    {s.status === 'succeeded' && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden />}
                    {s.status === 'failed' && <XCircle className="h-3.5 w-3.5 text-destructive" aria-hidden />}
                    {s.status === 'running' && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden />}
                    <span className="text-muted-foreground">{s.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {showComposer && (
        <IntakeComposer
          matterId={matterId}
          onSubmitted={(runId) => setPinnedRunId(runId)}
        />
      )}

      <ExtractedFactsPanel extraction={extraction} />

      {classification.authorities.length > 0 && (
        <AuthorityRouterPanel
          suggestion={classification}
          onContinue={() => {
            // CTA advances to retrieval (when next step is retrieve).
            // Hooked up to useStartAgentRun in a follow-up if needed.
          }}
        />
      )}

      {evidence.length > 0 && <EvidenceChecklistPanel items={evidence} />}

      <RetrievalResultsPanel matterId={matterId} />

      {questions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Eksik bilgiler</CardTitle>
            <CardDescription>Motor sormak istediği soruları burada listeler.</CardDescription>
          </CardHeader>
          <CardContent>
            <MissingQuestionsPanel
              questions={questions}
              onAnswer={(key, value) => {
                const prev = (dsl.answers as Record<string, string> | undefined) ?? {};
                answer.mutate({ ...prev, [key]: value });
              }}
            />
          </CardContent>
        </Card>
      )}

      {isLawyer && runs.data && runs.data.items.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Çalıştırma geçmişi</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 font-sans text-xs">
              {runs.data.items.map((r: AgentRunT) => (
                <li key={r.id} className="flex items-center justify-between">
                  <span className="font-mono">{r.id}</span>
                  <span className="text-muted-foreground">{r.workflow} · {r.status}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}


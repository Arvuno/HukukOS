'use client';
import { useState } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useMode } from '@/lib/mode';
import { usePrecedentRun } from '@/lib/hooks/precedent-hooks';
import { PrecedentSearchPanel } from './precedent-search-panel';
import { ResearchMemoPreview } from './research-memo-preview';
import type { PrecedentAnalysisT, ResearchMemoT } from '@/lib/api/schemas/precedent';

interface Props {
  matterId: string;
}

function safeParseAnalysis(output: unknown): PrecedentAnalysisT | null {
  if (!output) return null;
  try { return output as PrecedentAnalysisT; } catch { return null; }
}

function safeParseMemo(output: unknown): ResearchMemoT | null {
  if (!output) return null;
  try { return output as ResearchMemoT; } catch { return null; }
}

/** Engine stores final output under `outputSnapshot.value` (open `unknown`). */
function extractOutput(run: { outputSnapshot?: { value?: unknown } } | undefined): unknown {
  return run?.outputSnapshot?.value;
}

export function PrecedentWorkspace({ matterId }: Props) {
  const { isLawyer } = useMode();
  const [analysisRunId, setAnalysisRunId] = useState<string | null>(null);

  const analysisRun = usePrecedentRun(analysisRunId);
  const memoRun = usePrecedentRun(null);

  if (!isLawyer) {
    return (
      <div data-testid="precedent-workspace-citizen" className="p-4 text-sm text-muted-foreground">
        İçtihat araştırması yalnızca avukat modunda kullanılabilir.
      </div>
    );
  }

  return (
    <div data-testid="precedent-workspace" className="space-y-4 p-4">
      <h1 className="text-xl font-semibold">İçtihat Analizi</h1>
      <Tabs defaultValue="search">
        <TabsList>
          <TabsTrigger value="search">Ara</TabsTrigger>
          <TabsTrigger value="analysis">Karşılaştırma</TabsTrigger>
          <TabsTrigger value="memo">Araştırma Notu</TabsTrigger>
        </TabsList>
        <TabsContent value="search" className="space-y-3">
          <PrecedentSearchPanel matterId={matterId} onAnalysisStart={setAnalysisRunId} />
        </TabsContent>
        <TabsContent value="analysis" className="space-y-3">
          {(() => {
            const a = safeParseAnalysis(extractOutput(analysisRun.data));
            if (!a) {
              return <p className="text-sm text-muted-foreground">Henüz analiz çalıştırılmadı.</p>;
            }
            return (
              <div className="space-y-2">
                {a.precedents.map((p) => (
                  <pre key={p.id} className="rounded bg-muted p-2 text-[10px]">{p.title}</pre>
                ))}
              </div>
            );
          })()}
        </TabsContent>
        <TabsContent value="memo" className="space-y-3">
          {(() => {
            const m = safeParseMemo(extractOutput(memoRun.data));
            return <ResearchMemoPreview memo={m} matterId={matterId} />;
          })()}
        </TabsContent>
      </Tabs>
    </div>
  );
}

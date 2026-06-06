'use client';

import { CheckCircle2, FileQuestion, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useMode } from '@/lib/mode';
import { strings } from '@/lib/i18n/strings';
import { useAgentRunsForMatter } from '@/lib/hooks';

interface Props { matterId: string }

export function AgentPanel({ matterId }: Props) {
  const { isCitizen, isLawyer } = useMode();
  const copy = isLawyer ? strings.lawyer : strings.citizen;
  const runs = useAgentRunsForMatter(matterId);
  const activeRun = runs.data?.find((r) => r.status === 'running');
  const completedSteps = activeRun?.steps.filter((s) => s.status === 'succeeded').length ?? 0;
  const totalSteps = activeRun?.steps.length ?? 0;
  const progress = totalSteps ? (completedSteps / totalSteps) * 100 : 0;

  return (
    <aside aria-label="Ajan paneli" className="flex h-full w-80 shrink-0 flex-col gap-4 border-l border-border bg-card p-4 font-sans text-sm">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2 text-primary">
            <Sparkles className="h-4 w-4" aria-hidden />
            <CardTitle className="text-base">Ajan durumu</CardTitle>
          </div>
          <CardDescription>
            {activeRun ? 'Ajan şu anda çalışıyor.' : 'Aktif bir çalışma yok.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activeRun ? (
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Tamamlanan adım</span>
                <span>{completedSteps} / {totalSteps}</span>
              </div>
              <Progress value={progress} />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Yeni bir çalışma başlatmak için aşağıdaki adımları izleyin.</p>
          )}
          <Button asChild className="mt-4 w-full" size="sm">
            <a href={`/isler/${matterId}/akis`}>Akışı aç</a>
          </Button>
        </CardContent>
      </Card>

      {isCitizen && (
        <Card className="border-accent/50 bg-accent/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{copy.whatYouNeedToPrepare}</CardTitle>
            <CardDescription>İlerlemek için bunlar gerekli olabilir.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Checklist label="İş sözleşmesi veya yazılı bildirim" />
            <Checklist label="İhbar süresi hesabı" />
            <Checklist label="Varsa yazışmalar / e-postalar" />
          </CardContent>
        </Card>
      )}

      {isLawyer && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{copy.missingInformation}</CardTitle>
            <CardDescription>2 madde bekliyor.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-xs">
              <li>· İhbar ödemesi makbuzu</li>
              <li>· SGK kayıtları</li>
            </ul>
          </CardContent>
        </Card>
      )}

      <p className="mt-auto rounded-md bg-muted/60 px-3 py-2 text-[11px] text-muted-foreground">
        {isCitizen ? copy.citizenDisclaimer : copy.lawyerDisclaimer}
      </p>
    </aside>
  );
}

function Checklist({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 rounded border border-border bg-background px-2 py-1.5">
      <FileQuestion className="h-4 w-4 text-muted-foreground" aria-hidden />
      <span className="flex-1">{label}</span>
      <CheckCircle2 className="h-4 w-4 text-muted-foreground/40" aria-hidden />
    </div>
  );
}

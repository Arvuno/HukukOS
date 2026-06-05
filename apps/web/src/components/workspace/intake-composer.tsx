'use client';
import { useState } from 'react';
import { useIntake } from '@/lib/hooks/use-intake';
import { useStartAgentRun } from '@/lib/hooks/use-start-agent-run';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Sparkles, Loader2 } from 'lucide-react';
import { useMode } from '@/lib/mode';

export function IntakeComposer({ matterId, onSubmitted }: { matterId: string; onSubmitted?: (runId: string) => void }) {
  const { isLawyer } = useMode();
  const [text, setText] = useState('');
  const intake = useIntake(matterId);
  const start = useStartAgentRun(matterId);
  const busy = intake.isPending || start.isPending;

  async function handleSubmit() {
    if (text.trim().length < 20) return;
    await intake.mutateAsync({ story: text });
    const run = await start.mutateAsync({
      persona: isLawyer ? 'lawyer_co_pilot' : 'citizen_assistant',
      workflow: 'intake',
      input: { rawInput: text },
    });
    setText('');
    onSubmitted?.(run.id);
  }

  return (
    <div data-testid="intake-composer" className="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
      <Textarea
        aria-label="Olayı anlatın"
        placeholder="Olayı kendi cümlelerinizle anlatın. En az 20 karakter."
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') void handleSubmit(); }}
        rows={5}
        disabled={busy}
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{text.length} / 20+ karakter</span>
        <Button onClick={() => void handleSubmit()} disabled={busy || text.trim().length < 20}>
          {busy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden /> : <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden />}
          {isLawyer ? 'Ajanı çalıştır' : 'Hikâyemi gönder'}
        </Button>
      </div>
    </div>
  );
}

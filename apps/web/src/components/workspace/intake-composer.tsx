'use client';
import { useState } from 'react';
import { useIntake } from '@/lib/hooks/use-intake';
import { useStartAgentRun } from '@/lib/hooks/use-start-agent-run';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Send } from 'lucide-react';
import { useMode } from '@/lib/mode';

export function IntakeComposer({ matterId, onSubmitted }: { matterId: string; onSubmitted?: (runId: string) => void }) {
  const { isLawyer } = useMode();
  const [text, setText] = useState('');
  const intake = useIntake(matterId);
  const start = useStartAgentRun(matterId);
  const busy = intake.isPending || start.isPending;
  const canSubmit = text.trim().length >= 20 && !busy;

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
    <div data-testid="intake-composer" className="rounded-lg border border-border bg-card shadow-sm">
      <div className="border-b border-border/50 px-4 py-3">
        <h3 className="font-serif text-sm font-semibold">
          {isLawyer ? 'Olay açıklaması' : 'Hikâyenizi anlatın'}
        </h3>
        <p className="mt-0.5 font-sans text-xs text-muted-foreground">
          Olayı kendi cümlelerinizle anlatın. Sistem olguları, tarafları ve delilleri otomatik çıkaracaktır.
        </p>
      </div>
      <div className="p-4">
        <Textarea
          aria-label="Olayı anlatın"
          placeholder="Örneğin: İş yerimden haksız yere çıkarıldım. İş sözleşmem 3 yıldır devam ediyordu ve ihbar sürem ödenmedi..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) void handleSubmit(); }}
          rows={5}
          disabled={busy}
          className="resize-none border-border/60 bg-background focus:border-primary/40"
        />
        <div className="mt-3 flex items-center justify-between">
          <span className={`font-sans text-xs ${text.trim().length >= 20 ? 'text-success' : 'text-muted-foreground'}`}>
            {text.length} / 20+ karakter
          </span>
          <Button onClick={() => void handleSubmit()} disabled={!canSubmit}>
            {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden /> : <Send className="mr-1.5 h-3.5 w-3.5" aria-hidden />}
            {isLawyer ? 'Ajanı çalıştır' : 'Hikâyemi gönder'}
          </Button>
        </div>
      </div>
    </div>
  );
}

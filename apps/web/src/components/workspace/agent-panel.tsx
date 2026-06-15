'use client';

import { useState } from 'react';
import { CheckCircle2, FileQuestion, Sparkles, ShieldAlert, Loader2, ChevronDown, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { useMode } from '@/lib/mode';
import { strings } from '@/lib/i18n/strings';
import { useAgentRunsForMatter } from '@/lib/hooks';

interface Props { matterId: string }

const agentJourney = [
  'Sorununuzu anlama',
  'Olguları çıkarma',
  'Eksik ayrıntıları denetleme',
  'Hukuki kaynakları bulma',
  'İçtihatları bulma',
  'Dilekçe taslağını hazırlama',
  'İddiaları doğrulama',
  'Dışa aktarımı hazırlama',
];

export function AgentPanel({ matterId }: Props) {
  const { isCitizen, isLawyer } = useMode();
  const copy = isLawyer ? strings.lawyer : strings.citizen;
  const runs = useAgentRunsForMatter(matterId);
  const activeRun = runs.data?.find((r) => r.status === 'running');
  const completedSteps = activeRun?.steps.filter((s) => s.status === 'succeeded').length ?? 0;
  const totalSteps = activeRun?.steps.length ?? 0;
  const progress = totalSteps ? (completedSteps / totalSteps) * 100 : 0;

  return (
    <aside aria-label="Ajan paneli" className="hidden h-full w-[22rem] shrink-0 flex-col gap-4 overflow-y-auto border-l border-border/70 bg-card/70 p-4 font-sans text-sm xl:flex">
      <Card className="surface-panel shadow-none">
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
            <div className="space-y-3">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Tamamlanan adım</span>
                <span className="font-mono">{completedSteps} / {totalSteps}</span>
              </div>
              <div className="relative overflow-hidden rounded-full">
                <Progress value={progress} className="h-2" />
                <span className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-progress-sheen" />
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-[10px]">
                  {activeRun.persona}
                </Badge>
                {activeRun.status === 'running' && (
                  <span className="flex items-center gap-1 text-[10px] text-primary">
                    <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden /> Çalışıyor
                  </span>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Yeni bir çalışma başlatmak için bilgi toplama sekmesinden hikâyenizi gönderin.
            </p>
          )}
          <div className="mt-4 rounded-2xl border border-border/60 bg-muted/25 p-3">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Ajan yolculuğu</p>
            <ol className="space-y-2">
              {agentJourney.map((item, index) => {
                const activeIndex = Math.min(completedSteps, agentJourney.length - 1);
                const done = activeRun ? index < activeIndex : false;
                const current = activeRun ? index === activeIndex : false;
                return (
                  <li key={item} className="flex items-center gap-2 text-xs">
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] ${
                      done ? 'border-success/30 bg-success/10 text-success' :
                      current ? 'border-primary/30 bg-primary/10 text-primary animate-float-y' :
                      'border-border/70 bg-background text-muted-foreground'
                    }`}>
                      {index + 1}
                    </span>
                    <span className={current ? 'text-foreground' : 'text-muted-foreground'}>{item}</span>
                  </li>
                );
              })}
            </ol>
          </div>
          <Button asChild className="mt-4 w-full" size="sm">
            <a href={`/isler/${matterId}/akis`}>Akışı aç</a>
          </Button>
        </CardContent>
      </Card>

      {isCitizen && (
        <Card className="surface-panel border-accent/50 bg-accent/15 shadow-none">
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
        <>
          <Card className="surface-panel shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{copy.missingInformation}</CardTitle>
              <CardDescription>2 madde bekliyor.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1.5 text-xs">
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-warning" aria-hidden />
                  İhbar ödemesi makbuzu
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-warning" aria-hidden />
                  SGK kayıtları
                </li>
              </ul>
            </CardContent>
          </Card>

          <LawyerOverrideCard />
        </>
      )}

      <p className="mt-auto rounded-2xl border border-border/60 bg-muted/40 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
        {isCitizen ? copy.citizenDisclaimer : copy.lawyerDisclaimer}
      </p>
    </aside>
  );
}

function Checklist({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-2">
      <FileQuestion className="h-4 w-4 text-muted-foreground" aria-hidden />
      <span className="flex-1 text-sm">{label}</span>
      <CheckCircle2 className="h-4 w-4 text-muted-foreground/30" aria-hidden />
    </div>
  );
}

function LawyerOverrideCard() {
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = useState(true);

  const overrideItems = [
    { key: 'skip_validation', label: 'Doğrulamayı atla', desc: 'Taslak doğrulama adımını geçersiz kıl.' },
    { key: 'force_template', label: 'Şablon zorla', desc: 'Motor seçimini geçersiz kıl, manuel şablon kullan.' },
    { key: 'include_dissent', label: 'Karşı oy ekle', desc: 'Azınlık görüşlerini taslağa dahil et.' },
  ];

  return (
    <Card className="surface-panel border-warning/20 shadow-none">
      <CardHeader className="pb-3">
        <button type="button" onClick={() => setExpanded((value) => !value)} className="flex w-full items-start justify-between gap-3 text-left">
          <div>
            <div className="flex items-center gap-2 text-warning">
              <ShieldAlert className="h-4 w-4" aria-hidden />
              <CardTitle className="text-base">Avukat geçersiz kılmaları</CardTitle>
            </div>
            <CardDescription className="mt-1">Motor varsayılanlarını kontrollü biçimde geçersiz kılın.</CardDescription>
          </div>
          <ChevronDown className={`mt-1 h-4 w-4 text-muted-foreground transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
      </CardHeader>
      {expanded && (
        <CardContent className="space-y-2">
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-border/60 bg-muted/35 px-3 py-2 text-[11px] text-muted-foreground">
            <Scale className="h-3.5 w-3.5" aria-hidden />
            Her geçersiz kılma denetim izi ile birlikte kaydedilir.
          </div>
          {overrideItems.map((item) => {
            const active = overrides[item.key] ?? false;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setOverrides((p) => ({ ...p, [item.key]: !p[item.key] }))}
                className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-3 text-left transition-colors ${
                  active
                    ? 'border-warning/40 bg-warning/5'
                    : 'border-border bg-background hover:bg-muted/50'
                }`}
              >
                <span className={`mt-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border transition-colors ${
                  active ? 'border-warning bg-warning text-warning-foreground' : 'border-border'
                }`}>
                  {active && <CheckCircle2 className="h-3 w-3" />}
                </span>
                <span className="flex-1">
                  <span className="block text-xs font-medium">{item.label}</span>
                  <span className="block text-[10px] leading-relaxed text-muted-foreground">{item.desc}</span>
                </span>
              </button>
            );
          })}
        </CardContent>
      )}
    </Card>
  );
}

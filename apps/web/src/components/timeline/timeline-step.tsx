import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { StepStatusIcon } from './step-status-icon';
import { StepTypeIcon } from './step-type-icon';
import { ConfidencePill } from '@/components/citations/confidence-pill';
import { cn } from '@/lib/utils';
import type { AgentStepT } from '@/lib/api/schemas/agent-run';

const stageTitles: Record<string, string> = {
  classify: 'Sorunun hukuki çerçevesini kurma',
  intake: 'Sorununuzu anlama',
  retrieve: 'Hukuki kaynakları bulma',
  evidence_check: 'Eksik delilleri denetleme',
  draft: 'Dilekçe taslağını hazırlama',
  validate: 'İddiaları doğrulama',
  review: 'Avukat incelemesine hazırlama',
  export: 'Dışa aktarımı hazırlama',
  clarify: 'Eksik ayrıntıları netleştirme',
  tool: 'Araç çıktısını işleme',
  wait: 'Geri bildirim bekleme',
  subagent: 'Uzman ajan katkısı',
};

const stepDescriptions: Record<string, string> = {
  classify: 'Olayınız hukuki açıdan sınıflandırılarak uygun başvuru mercileri belirlenir.',
  intake: 'Anlatımınızdaki olay örgüsündeki hukuki açıdan ilgili unsurlar, taraflar ve deliller çıkarılır.',
  retrieve: 'Mevzuat, içtihat ve ilgili kaynaklar taranarak taslak için referanslar toplanır.',
  evidence_check: 'Delil listesi kontrol edilir ve eksik belgeler tespit edilir.',
  draft: 'Toplanan kaynaklar ve olgular ışığında dilekçe taslağı hazırlanır.',
  validate: 'Taslaktaki her iddia kaynaklarla çapraz doğrulanır.',
  review: 'Taslak, avukat incelemesi için hazırlanır.',
  export: 'Belge dışa aktarım formatına dönüştürülür.',
};

interface Props {
  step: AgentStepT;
  onClick?: () => void;
  active?: boolean;
}

export function TimelineStep({ step, onClick, active }: Props) {
  const [expanded, setExpanded] = useState(false);
  const description = stepDescriptions[step.kind];
  const stageTitle = stageTitles[step.kind] ?? step.label;
  const isRunning = step.status === 'running';

  return (
    <div
      data-testid={`timeline-step-${step.id}`}
      data-active={active}
      data-status={step.status}
      data-kind={step.kind}
      className={cn(
        'group relative rounded-lg border bg-card transition-all',
        active ? 'border-primary/30 shadow-sm' : 'border-border hover:border-border/80',
        isRunning && 'border-primary/20',
      )}
    >
      <button
        type="button"
        onClick={() => { onClick?.(); if (description) setExpanded((e) => !e); }}
        className="flex w-full items-center gap-3 px-3 py-3 text-left"
      >
        <span className={cn(
          'flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl transition-colors',
          isRunning ? 'bg-primary/10 text-primary animate-pulse-ring' : 'bg-muted text-muted-foreground',
          step.status === 'succeeded' && 'bg-success/10 text-success',
          step.status === 'failed' && 'bg-destructive/10 text-destructive',
          (step.status === 'awaiting_user' || step.status === 'awaiting_lawyer') && 'bg-warning/10 text-warning',
        )}>
          <StepTypeIcon type={step.kind} className="h-3.5 w-3.5" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate font-sans text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {stageTitle}
          </span>
          <span className="mt-0.5 block truncate font-sans text-sm font-medium text-foreground">
            {step.label}
          </span>
        </span>

        <span className="flex flex-shrink-0 items-center gap-2">
          {step.confidence != null && (
            <ConfidencePill confidence={step.confidence >= 0.75 ? 'high' : step.confidence >= 0.45 ? 'medium' : 'low'} />
          )}
          <StepStatusIcon status={step.status} />
          {step.durationMs !== undefined && (
            <span className="font-mono text-[10px] text-muted-foreground">
              {(step.durationMs / 1000).toFixed(1)}s
            </span>
          )}
          {description && (
            <motion.span animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.15 }}>
              <ChevronDown className="h-3 w-3 text-muted-foreground" aria-hidden />
            </motion.span>
          )}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && description && (
          <motion.div
            key="desc"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="border-t border-border/50 bg-muted/25 px-3 py-3">
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground/70">Neden önemli: </span>
                {description}
              </p>
              {step.warnings.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {step.warnings.map((w, i) => (
                    <li key={i} className="flex items-start gap-1.5 font-sans text-xs text-warning">
                      <span className="mt-1 h-1 w-1 flex-shrink-0 rounded-full bg-warning" aria-hidden />
                      {w}
                    </li>
                  ))}
                </ul>
              )}
              {step.error && (
                <p className="mt-2 font-sans text-xs text-destructive">{step.error}</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

'use client';

import { useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WizardNav } from './wizard-nav';
import { Progress } from '@/components/ui/progress';
import { useMode } from '@/lib/mode';

export interface WizardStepDef { id: string; title: string; description?: string; render: () => ReactNode; canProceed?: () => boolean }

interface Props {
  steps: WizardStepDef[];
  onComplete: () => Promise<void> | void;
  onCancel?: () => void;
  storageKey: string;
}

// Forward-looking hooks for the form/draft-persistence task (Task 24).
// Uncomment when wiring draft load/save:
// const STORAGE_VERSION = 1;
// interface Draft { version: number; step: number; data: Record<string, unknown> }

export function WizardShell({ steps, onComplete, onCancel, storageKey }: Props) {
  const { mode } = useMode();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [_data, _setData] = useState<Record<string, unknown>>({});

  const total = steps.length;
  const progress = ((step + 1) / total) * 100;
  const isLast = step === total - 1;
  const current = steps[step]!;
  const canProceed = current.canProceed ? current.canProceed() : true;

  const handleNext = async () => {
    if (!canProceed) return;
    if (!isLast) {
      setStep((s) => s + 1);
      return;
    }
    setSubmitting(true);
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) localStorage.removeItem(storageKey);
      await onComplete();
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = () => setStep((s) => Math.max(0, s - 1));

  return (
    <div data-density={mode === 'lawyer' ? 'compact' : 'comfortable'} className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between font-sans text-xs text-muted-foreground">
          <span>Adım {step + 1} / {total}</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <Progress value={progress} />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
          className="rounded-lg border border-border bg-card p-6"
        >
          <h2 className="font-serif text-2xl font-semibold tracking-tight">{current.title}</h2>
          {current.description && <p className="mt-1 font-sans text-sm text-muted-foreground">{current.description}</p>}
          <div className="mt-6">{current.render()}</div>
        </motion.div>
      </AnimatePresence>

      <WizardNav
        step={step}
        total={total}
        isLast={isLast}
        canProceed={canProceed}
        submitting={submitting}
        onBack={handleBack}
        onNext={handleNext}
        onCancel={onCancel}
      />
    </div>
  );
}

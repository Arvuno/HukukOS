'use client';

import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  step: number;
  total: number;
  isLast: boolean;
  canProceed: boolean;
  submitting: boolean;
  onBack: () => void;
  onNext: () => void;
  onCancel?: () => void;
}

export function WizardNav({ step, isLast, canProceed, submitting, onBack, onNext, onCancel }: Props) {
  return (
    <div className="flex items-center justify-between font-sans">
      <div className="flex items-center gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            <X className="mr-1 h-4 w-4" aria-hidden /> İptal
          </Button>
        )}
        {step > 0 && (
          <Button type="button" variant="secondary" size="sm" onClick={onBack}>
            <ArrowLeft className="mr-1 h-4 w-4" aria-hidden /> Geri
          </Button>
        )}
      </div>
      <Button type="button" size="sm" onClick={onNext} disabled={!canProceed || submitting} data-testid="wizard-next">
        {submitting ? 'Oluşturuluyor…' : isLast ? (<><Check className="mr-1 h-4 w-4" aria-hidden /> Oluştur</>) : (<>İleri <ArrowRight className="ml-1 h-4 w-4" aria-hidden /></>)}
      </Button>
    </div>
  );
}

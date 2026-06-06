'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { WizardShell, type WizardStepDef, WizardSummary } from '@/components/wizard';
import { matters } from '@/lib/api';
import type { MatterCreateT } from '@/lib/api/schemas/matter';
import { useMode } from '@/lib/mode';
import { strings } from '@/lib/i18n/strings';
import { StepBasics, StepParties, StepFacts, domains } from './steps';

export interface WizardFormData {
  title: string;
  workflowType: string;
  domain: string;
  partyName: string;
  partyContact: string;
  opponentName: string;
  summary: string;
}

const empty: WizardFormData = { title: '', workflowType: '', domain: '', partyName: '', partyContact: '', opponentName: '', summary: '' };

const STORAGE_KEY = 'hukukos.wizard.matter';

export function WizardForm() {
  const router = useRouter();
  const qc = useQueryClient();
  const { mode, isLawyer } = useMode();
  const [data, setData] = useState<WizardFormData>(empty);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try { setData({ ...empty, ...(JSON.parse(raw) as Partial<WizardFormData>) }); } catch { /* ignore */ }
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data, hydrated]);

  const set = useCallback((next: Partial<WizardFormData>) => setData((d) => ({ ...d, ...next })), []);

  const mutation = useMutation({
    mutationFn: (input: MatterCreateT) => matters.create(input),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['matters'] });
      localStorage.removeItem(STORAGE_KEY);
      toast.success('İş oluşturuldu', { description: created.title });
      router.push(`/isler/${created.id}`);
    },
    onError: () => toast.error('İş oluşturulamadı', { description: 'Lütfen tekrar deneyin.' }),
  });

  const steps: WizardStepDef[] = useMemo(() => {
    const copy = strings[mode];
    const step1Title = isLawyer ? copy.wizardStep1Lawyer : copy.wizardStep1Citizen;
    return [
      {
        id: 'basics',
        title: step1Title,
        description: 'İşinizin temel bilgileri.',
        canProceed: () => Boolean(data.title && data.workflowType),
        render: () => <StepBasics data={data} set={set} />,
      },
      {
        id: 'parties',
        title: 'Taraflar',
        description: 'Siz (veya müvekkiliniz) ve karşı taraf.',
        canProceed: () => Boolean(data.partyName && data.opponentName),
        render: () => <StepParties data={data} set={set} />,
      },
      {
        id: 'facts',
        title: 'Olayın özeti',
        description: 'Ne oldu, ne zaman oldu?',
        canProceed: () => data.summary.trim().length >= 20,
        render: () => <StepFacts data={data} set={set} />,
      },
      {
        id: 'review',
        title: 'Gözden geçir',
        description: 'Bilgileri kontrol edin ve işi oluşturun.',
        canProceed: () => true,
        render: () => (
          <WizardSummary
            items={[
              { label: 'Başlık', value: data.title || '—' },
              { label: 'İş akışı', value: data.workflowType || '—' },
              { label: 'Alan', value: data.domain || '—' },
              { label: 'Müvekkil', value: data.partyName || '—' },
              { label: 'Karşı taraf', value: data.opponentName || '—' },
              { label: 'Özet', value: <span className="line-clamp-3">{data.summary || '—'}</span> },
            ]}
          />
        ),
      },
    ];
  }, [data, isLawyer, mode, set]);

  return (
    <WizardShell
      steps={steps}
      storageKey={STORAGE_KEY}
      onCancel={() => { localStorage.removeItem(STORAGE_KEY); router.push('/isler'); }}
      onComplete={async () => {
        // Wire CreateLegalMatter doesn't accept top-level parties/facts; nest
        // them into structuredDslJson so the UI projection (deriveMatterUi) can
        // hydrate them via the wizard review step. structuredDslJson is typed
        // as `Record<string, unknown>` on the wire; widen our literal to match.
        await mutation.mutateAsync({
          title: data.title,
          jurisdiction: 'TR',
          workflowType: data.workflowType,
          domain: data.domain || domains[data.workflowType] || 'diger',
          dslSchemaVersion: '1.0',
          structuredDslJson: {
            parties: [
              { id: 'p_client', name: data.partyName, role: 'plaintiff', isOurClient: true, contact: data.partyContact || undefined },
              { id: 'p_opp', name: data.opponentName, role: 'defendant', isOurClient: false },
            ],
            facts: data.summary ? [{ key: 'olay_ozeti', value: data.summary }] : [],
            summary: data.summary,
          } as Record<string, unknown>,
        });
      }}
    />
  );
}

'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { matters } from '@/lib/api';
import type { IntakeRequestT } from '@/lib/api/schemas/matter';

export function useIntake(matterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: IntakeRequestT) => matters.intake(matterId, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['matters', matterId] });
      qc.invalidateQueries({ queryKey: ['agent-runs', 'matter', matterId] });
    },
  });
}

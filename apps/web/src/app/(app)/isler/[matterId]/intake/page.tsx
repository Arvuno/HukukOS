'use client';

import { use } from 'react';
import { IntakeTab } from '@/components/workspace/intake-tab';

export default function MatterIntakePage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = use(params);
  return <IntakeTab matterId={matterId} />;
}

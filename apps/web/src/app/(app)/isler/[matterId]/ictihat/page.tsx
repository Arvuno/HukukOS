'use client';

import { use } from 'react';
import { PrecedentWorkspace } from '@/components/precedent';

export default function IctihatPage({ params }: { params: Promise<{ matterId: string }> }) {
  const { matterId } = use(params);
  return <PrecedentWorkspace matterId={matterId} />;
}

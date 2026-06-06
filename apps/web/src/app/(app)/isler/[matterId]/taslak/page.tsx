'use client';

import { use } from 'react';
import { DraftTab } from '@/components/workspace/draft-tab';

export default function MatterDraftPage({
  params,
}: {
  params: Promise<{ matterId: string }>;
}) {
  const { matterId } = use(params);
  return <DraftTab matterId={matterId} />;
}

'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';

const USE_MOCKS = process.env['NEXT_PUBLIC_USE_MOCKS'] !== 'false';

export function MSWProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!USE_MOCKS);

  useEffect(() => {
    if (!USE_MOCKS) return;
    let cancelled = false;
    (async () => {
      const { worker } = await import('@/mocks/browser');
      await worker.start({ onUnhandledRequest: 'bypass' });
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center font-sans text-sm text-muted-foreground">
        HukukOS yükleniyor…
      </div>
    );
  }

  return <>{children}</>;
}

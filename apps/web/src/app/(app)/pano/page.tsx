'use client';

import { useQuery } from '@tanstack/react-query';
import { health } from '@/lib/api';

export default function DashboardPage() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['health'],
    queryFn: () => health.get(),
    refetchInterval: 5000,
  });

  return (
    <div className="p-8 font-sans">
      <h1 className="text-2xl font-semibold">Pano</h1>
      <p className="mt-2 text-sm text-muted-foreground">Sistem durumu kontrol ediliyor…</p>
      <div className="mt-6 rounded-lg border bg-card p-4 font-mono text-sm">
        {isLoading && <span>Yükleniyor…</span>}
        {isError && <span className="text-destructive">Hata: {String(error)}</span>}
        {data && (
          <pre>{JSON.stringify(data, null, 2)}</pre>
        )}
      </div>
    </div>
  );
}

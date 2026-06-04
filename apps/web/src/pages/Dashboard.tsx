import { useQuery } from '@tanstack/react-query';
import { Card } from '@hukukos/ui';
import { api } from '../lib/api.js';

interface Health {
  status: string;
  service: string;
  version: string;
  timestamp: string;
}

export function DashboardPage() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => api.apiGet<Health>('/health'),
    refetchInterval: 10_000,
  });

  const sources = useQuery({
    queryKey: ['sources'],
    queryFn: () => api.apiGet<{ sources: Array<{ id: string; displayName: string; requiresNetwork: boolean }> }>('/api/v1/sources'),
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold">Sistem Durumu</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="API Sağlık Durumu" description={health.data?.service ?? '—'}>
          {health.isLoading ? (
            <span className="text-sm text-neutral-500">Yükleniyor…</span>
          ) : health.isError ? (
            <span className="text-sm text-red-600">Bağlantı kurulamadı.</span>
          ) : (
            <div className="text-sm">
              <div>
                Durum: <span className="font-mono text-emerald-600">{health.data?.status}</span>
              </div>
              <div>
                Sürüm: <span className="font-mono">{health.data?.version}</span>
              </div>
              <div className="text-neutral-500">{health.data?.timestamp}</div>
            </div>
          )}
        </Card>

        <Card title="Yasal Kaynaklar" description="Yapılandırılmış adaptörler">
          {sources.isLoading ? (
            <span className="text-sm text-neutral-500">Yükleniyor…</span>
          ) : sources.data ? (
            <ul className="space-y-1 text-sm">
              {sources.data.sources.map((s) => (
                <li key={s.id} className="flex items-center justify-between">
                  <span>{s.displayName}</span>
                  <span className="font-mono text-xs text-neutral-500">{s.id}</span>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-sm text-neutral-500">—</span>
          )}
        </Card>
      </div>
    </div>
  );
}

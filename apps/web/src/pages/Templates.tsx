import { useQuery } from '@tanstack/react-query';
import { Card } from '@hukukos/ui';
import { api } from '../lib/api.js';

interface Template {
  id: string;
  title: string;
  domain: string;
  description: string;
  placeholders: Array<{ name: string; description: string }>;
}

export function TemplatesPage() {
  const q = useQuery({
    queryKey: ['templates'],
    queryFn: () => api.apiGet<{ templates: Template[] }>('/api/v1/templates'),
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold">Şablonlar</h2>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        HukukOS'a dahil edilen iskelet şablonlar. Tüm şablonlar taslaktır; avukat incelemesi zorunludur.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        {q.data?.templates.map((t) => (
          <Card key={t.id} title={t.title} description={t.description}>
            <div className="space-y-2 text-sm">
              <div className="font-mono text-xs text-neutral-500">{t.id} • {t.domain}</div>
              <div className="text-neutral-700 dark:text-neutral-300">Yer tutucular:</div>
              <ul className="list-disc space-y-1 pl-5 text-neutral-700 dark:text-neutral-300">
                {t.placeholders.map((p) => (
                  <li key={p.name}>
                    <span className="font-mono text-xs">{p.name}</span> — {p.description}
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

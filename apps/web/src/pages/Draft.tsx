import { useState } from 'react';
import { Button, Card, DraftNotice, Badge } from '@hukukos/ui';
import { api, ApiError } from '../lib/api.js';

interface DraftStep {
  index: number;
  action: string;
  text: string;
  citations: Array<{ id: string; label: string; quote: string; url?: string }>;
  durationMs: number;
}

interface DraftResult {
  answer: string;
  steps: DraftStep[];
  isDraft: true;
  refusalReason?: string;
}

export function DraftPage() {
  const [query, setQuery] = useState('Sözleşme serbestisi ilkesi nedir?');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DraftResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await api.apiPost<DraftResult>('/api/v1/draft', { query });
      setResult(r);
    } catch (e) {
      setError(e instanceof ApiError ? `${e.code}: ${e.message}` : 'Bilinmeyen hata');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <DraftNotice />

      <h2 className="text-2xl font-semibold">Taslak Sorgu</h2>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        Hukuki sorunuzu yazın. HukukOS yalnızca yapılandırılmış kaynaklara dayanarak bir taslak üretecektir.
      </p>

      <form onSubmit={onSubmit} className="space-y-3">
        <textarea
          className="w-full rounded-md border border-neutral-300 bg-white p-3 text-sm focus:border-accent focus:outline-none dark:border-neutral-700 dark:bg-neutral-900"
          rows={4}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Sorunuzu buraya yazın…"
        />
        <Button type="submit" loading={loading} disabled={query.trim().length < 3}>
          Taslak Üret
        </Button>
      </form>

      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
          {error}
        </div>
      )}

      {result && (
        <Card
          title={
            <div className="flex items-center gap-2">
              <span>Sonuç</span>
              <Badge tone="draft">TASLAK</Badge>
            </div>
          }
          description={`${result.steps.length} adım, kaynak temelli.`}
        >
          <div className="prose prose-sm max-w-none whitespace-pre-wrap text-sm">{result.answer}</div>

          {result.steps.length > 0 && (
            <div className="mt-6 border-t border-neutral-200 pt-4 dark:border-neutral-800">
              <h4 className="text-sm font-semibold">Adımlar</h4>
              <ol className="mt-2 space-y-3 text-sm">
                {result.steps.map((s) => (
                  <li key={s.index} className="rounded border border-neutral-200 p-3 dark:border-neutral-800">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs uppercase tracking-wide text-neutral-500">
                        {s.action}
                      </span>
                      <span className="text-xs text-neutral-500">{s.durationMs.toFixed(1)}ms</span>
                    </div>
                    {s.text && <p className="mt-1 text-neutral-700 dark:text-neutral-300">{s.text}</p>}
                    {s.citations.length > 0 && (
                      <ul className="mt-2 space-y-1 text-xs">
                        {s.citations.map((c, i) => (
                          <li key={`${c.id}-${i}`} className="font-mono text-neutral-600 dark:text-neutral-400">
                            • {c.label}: "{c.quote.slice(0, 80)}{c.quote.length > 80 ? '…' : ''}"
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

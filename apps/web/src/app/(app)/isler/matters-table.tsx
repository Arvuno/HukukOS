'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useMatters } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search } from 'lucide-react';
import type { MatterStatusT } from '@/lib/api/schemas/matter';

const statusLabels: Record<MatterStatusT, string> = {
  draft: 'Taslak',
  intake_in_progress: 'Bilgi toplama',
  in_review: 'İncelemede',
  ready_to_file: 'Sunuma hazır',
  filed: 'Dosyalandı',
  closed: 'Kapalı',
};

export function MattersTable() {
  const matters = useMatters();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!matters.data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return matters.data;
    return matters.data.filter((m) =>
      m.title.toLowerCase().includes(q) ||
      (m.domain ?? '').toLowerCase().includes(q) ||
      (m.workflowType ?? '').toLowerCase().includes(q),
    );
  }, [matters.data, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            className="pl-8"
            placeholder="İş ara…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="İşlerde ara"
            type="search"
          />
        </div>
        <Button asChild>
          <Link href="/isler/yeni"><Plus className="mr-2 h-4 w-4" aria-hidden /> Yeni iş</Link>
        </Button>
      </div>

      {matters.isLoading && <LoadingSkeleton shape="list" />}
      {matters.isError && <ErrorState code="FETCH_FAILED" message="İşler yüklenemedi." onRetry={() => matters.refetch()} />}
      {matters.data && matters.data.length === 0 && (
        <EmptyState title="Henüz iş yok" description="Yeni bir iş oluşturarak başlayın." />
      )}
      {matters.data && matters.data.length > 0 && (
        <div className="rounded-md border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="font-sans text-xs uppercase tracking-wider">Başlık</TableHead>
                <TableHead className="font-sans text-xs uppercase tracking-wider">Alan</TableHead>
                <TableHead className="font-sans text-xs uppercase tracking-wider">Durum</TableHead>
                <TableHead className="font-sans text-xs uppercase tracking-wider">Güncellendi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((m) => (
                <TableRow key={m.id} className="cursor-pointer">
                  <TableCell>
                    <Link href={`/isler/${m.id}`} className="block">
                      <p className="font-serif text-sm font-medium">{m.title}</p>
                      <p className="font-sans text-xs text-muted-foreground">{m.workflowType ?? '—'}</p>
                    </Link>
                  </TableCell>
                  <TableCell className="font-sans text-sm">{m.domain ?? '—'}</TableCell>
                  <TableCell><Badge variant="outline">{statusLabels[m.status as MatterStatusT] ?? m.status}</Badge></TableCell>
                  <TableCell className="font-sans text-xs text-muted-foreground">
                    {new Date(m.updatedAt).toLocaleDateString('tr-TR')}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { Library } from 'lucide-react';
import { sources } from '@/lib/api';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

export function LegalSourcesTable() {
  const q = useQuery({ queryKey: ['sources'], queryFn: ({ signal }) => sources.list(signal) });
  if (q.isLoading) return <LoadingSkeleton shape="list" />;
  if (q.isError) return <ErrorState code="FETCH_FAILED" message="Kaynaklar yüklenemedi." />;
  if (!q.data || q.data.length === 0) return <EmptyState icon={<Library className="h-8 w-8" />} title="Kaynak yok" />;
  return (
    <div className="rounded-md border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="font-sans text-xs uppercase tracking-wider">Başlık</TableHead>
            <TableHead className="font-sans text-xs uppercase tracking-wider">Tür</TableHead>
            <TableHead className="font-sans text-xs uppercase tracking-wider">Kayıt</TableHead>
            <TableHead className="font-sans text-xs uppercase tracking-wider">Son senkron</TableHead>
            <TableHead className="font-sans text-xs uppercase tracking-wider">Durum</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {q.data.map((s) => (
            <TableRow key={s.id}>
              <TableCell>
                <p className="font-serif text-sm font-medium">{s.title}</p>
                {s.reference && <p className="font-mono text-[11px] text-muted-foreground">{s.reference}</p>}
              </TableCell>
              <TableCell className="font-sans text-sm">{s.type}</TableCell>
              <TableCell className="font-sans text-sm">{s.entryCount.toLocaleString('tr-TR')}</TableCell>
              <TableCell className="font-sans text-xs text-muted-foreground">{new Date(s.lastSyncAt).toLocaleDateString('tr-TR')}</TableCell>
              <TableCell><Badge variant={s.status === 'active' ? 'default' : 'outline'}>{s.status}</Badge></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

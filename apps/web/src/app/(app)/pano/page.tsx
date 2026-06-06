'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, FileText, Layers, Plus } from 'lucide-react';
import { useMatters } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { health } from '@/lib/api';
import type { MatterStatusT } from '@/lib/api/schemas/matter';

const statusLabels: Record<MatterStatusT, string> = {
  draft: 'Taslak',
  intake_in_progress: 'Bilgi toplama',
  in_review: 'İncelemede',
  ready_to_file: 'Sunuma hazır',
  filed: 'Dosyalandı',
  closed: 'Kapalı',
};

const statusVariant: Record<MatterStatusT, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  draft: 'outline',
  intake_in_progress: 'secondary',
  in_review: 'secondary',
  ready_to_file: 'default',
  filed: 'default',
  closed: 'outline',
};

export default function DashboardPage() {
  const matters = useMatters();
  const healthQ = useQuery({ queryKey: ['health'], queryFn: () => health.get(), refetchInterval: 5000 });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">Pano</h1>
          <p className="mt-1 font-sans text-sm text-muted-foreground">
            Devam eden işler, son etkinlikler ve sistem durumu.
          </p>
        </div>
        <Button asChild>
          <Link href="/isler/yeni"><Plus className="mr-2 h-4 w-4" /> Yeni iş</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Toplam iş</CardDescription>
            <CardTitle className="text-3xl font-serif">
              {matters.data ? matters.data.length : <span className="text-muted-foreground">—</span>}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>İncelemede</CardDescription>
            <CardTitle className="text-3xl font-serif">
              {matters.data ? matters.data.filter((m) => m.status === 'in_review').length : '—'}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sistem</CardDescription>
            <CardTitle className="flex items-center gap-2 font-sans text-base">
              <span className={`h-2 w-2 rounded-full ${healthQ.data?.status === 'ok' ? 'bg-success' : 'bg-muted-foreground'}`} />
              {healthQ.data ? `v${healthQ.data.version}` : 'Kontrol ediliyor…'}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold">Son işler</h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/isler">Tümü <ArrowRight className="ml-1 h-3 w-3" aria-hidden /></Link>
          </Button>
        </div>
        {matters.isLoading && <LoadingSkeleton shape="list" />}
        {matters.isError && <ErrorState code="FETCH_FAILED" message="İşler yüklenemedi." onRetry={() => matters.refetch()} />}
        {matters.data && matters.data.length === 0 && (
          <EmptyState
            title="Henüz iş yok"
            description="Yeni bir iş oluşturarak başlayın."
            cta={<Button asChild><Link href="/isler/yeni">Yeni iş oluştur</Link></Button>}
          />
        )}
        {matters.data && matters.data.length > 0 && (
          <div className="space-y-2">
            {matters.data.slice(0, 4).map((m) => (
              <Link
                key={m.id}
                href={`/isler/${m.id}`}
                className="flex items-center justify-between rounded-md border border-border bg-card p-4 transition-colors hover:bg-muted/50"
              >
                <div className="min-w-0">
                  <p className="truncate font-serif text-base font-medium">{m.title}</p>
                  <p className="font-sans text-xs text-muted-foreground">
                    {m.domain} · {new Date(m.updatedAt).toLocaleDateString('tr-TR')}
                  </p>
                </div>
                <Badge variant={statusVariant[m.status as MatterStatusT] ?? 'outline'}>{statusLabels[m.status as MatterStatusT] ?? m.status}</Badge>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-3 font-serif text-xl font-semibold">Hızlı erişim</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Link href="/isler" className="group flex items-center gap-3 rounded-md border border-border bg-card p-4 transition-colors hover:bg-muted/50">
            <Layers className="h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="font-serif text-sm font-medium">Tüm işler</p>
              <p className="font-sans text-xs text-muted-foreground">Taslak ve devam eden dosyalar</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
          <Link href="/kaynak-yonetimi" className="group flex items-center gap-3 rounded-md border border-border bg-card p-4 transition-colors hover:bg-muted/50">
            <FileText className="h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="font-serif text-sm font-medium">Kaynak yönetimi</p>
              <p className="font-sans text-xs text-muted-foreground">Mevzuat ve içtihat</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
          <Link href="/api-anahtarlari" className="group flex items-center gap-3 rounded-md border border-border bg-card p-4 transition-colors hover:bg-muted/50">
            <Plus className="h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="font-serif text-sm font-medium">MCP token</p>
              <p className="font-sans text-xs text-muted-foreground">Ajan erişimi için</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}

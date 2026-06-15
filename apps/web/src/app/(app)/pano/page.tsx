'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, FileText, Layers, Plus, Activity, Scale, ShieldCheck, Sparkles } from 'lucide-react';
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

  const totalMatters = matters.data?.length ?? 0;
  const inReview = matters.data?.filter((m) => m.status === 'in_review').length ?? 0;
  const active = matters.data?.filter((m) => m.status === 'intake_in_progress').length ?? 0;
  const ready = matters.data?.filter((m) => m.status === 'ready_to_file').length ?? 0;

  return (
    <div className="space-y-8">
      <section className="surface-panel legal-grid overflow-hidden px-5 py-6 md:px-8 md:py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <p className="eyebrow">HukukOS çalışma merkezi</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight md:text-5xl">
              Dosyalar, ajan akışları ve kaynak güveni tek bakışta.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:text-base">
              Pano, aktif işlerin durumunu, inceleme bekleyen dosyaları ve sistem sağlığını aynı
              çalışma yüzeyinde toplar.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="legal-kicker"><Sparkles className="h-3.5 w-3.5" aria-hidden /> Ajan ilerlemesi görünür</span>
              <span className="legal-kicker"><ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Kaynak temelli taslaklar</span>
              <span className="legal-kicker"><Scale className="h-3.5 w-3.5" aria-hidden /> Avukat denetimi hazır</span>
            </div>
          </div>
          <Button asChild className="h-11 px-5">
            <Link href="/isler/yeni"><Plus className="mr-2 h-4 w-4" /> Yeni iş</Link>
          </Button>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Toplam iş" value={matters.data ? String(totalMatters) : undefined} detail="Tüm matter kayıtları" />
        <StatCard label="İncelemede" value={matters.data ? String(inReview) : undefined} detail="Avukat kontrolü bekliyor" />
        <StatCard label="Aktif ajan akışı" value={matters.data ? String(active) : undefined} detail="Bilgi toplama ve araştırma" />
        <StatCard label="Sunuma hazır" value={matters.data ? String(ready) : undefined} detail="Dışa aktarım öncesi son kontrol" />
        <Card className="surface-panel shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Sistem</CardDescription>
            <CardTitle className="flex items-center gap-2 font-sans text-base">
              <span className={`h-2 w-2 rounded-full ${healthQ.data?.status === 'ok' ? 'bg-success animate-pulse-soft' : 'bg-muted-foreground'}`} />
              {healthQ.data ? `v${healthQ.data.version}` : 'Kontrol ediliyor…'}
            </CardTitle>
            <CardDescription className="pt-1 text-xs">API ve ajan servisleri senkron</CardDescription>
          </CardHeader>
        </Card>
      </div>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.75fr)]">
        <div className="surface-panel p-5 md:p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="eyebrow">Dosya kuyruğu</p>
              <h2 className="mt-1 font-serif text-2xl font-semibold">Son işler</h2>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/isler">Tümü <ArrowRight className="ml-1 h-3 w-3" aria-hidden /></Link>
            </Button>
          </div>
          {matters.isLoading && <LoadingSkeleton shape="list" />}
          {matters.isError && <ErrorState code="FETCH_FAILED" message="İşler yüklenemedi." onRetry={() => matters.refetch()} />}
          {matters.data && matters.data.length === 0 && (
            <EmptyState
              title="Henüz iş yok"
              description="Yeni bir iş oluşturarak başlayın. Olayınızı anlatın, sistem kaynakları tarasın ve taslak hazırlasın."
              cta={<Button asChild><Link href="/isler/yeni">Yeni iş oluştur</Link></Button>}
            />
          )}
          {matters.data && matters.data.length > 0 && (
            <div className="space-y-3">
              {matters.data.slice(0, 5).map((m, index) => (
                <Link
                  key={m.id}
                  href={`/isler/${m.id}`}
                  className="flex items-center justify-between gap-3 rounded-[1.1rem] border border-border/70 bg-background/85 p-4 transition-all hover:border-primary/20 hover:shadow-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-muted-foreground">{String(index + 1).padStart(2, '0')}</span>
                      <p className="truncate font-serif text-lg font-medium">{m.title}</p>
                    </div>
                    <p className="mt-1.5 font-sans text-xs text-muted-foreground">
                      {m.domain} · {new Date(m.updatedAt).toLocaleDateString('tr-TR')}
                    </p>
                  </div>
                  <Badge variant={statusVariant[m.status as MatterStatusT] ?? 'outline'} className="ml-3 flex-shrink-0">
                    {statusLabels[m.status as MatterStatusT] ?? m.status}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Card className="surface-panel shadow-none">
            <CardHeader className="pb-4">
              <CardDescription>Çalışma modu</CardDescription>
              <CardTitle className="font-serif text-2xl">Ajan görünürlüğü</CardTitle>
            </CardHeader>
            <div className="space-y-3 px-6 pb-6 font-sans text-sm">
              {[
                'Sorununuzu anlama',
                'Olguları çıkarma',
                'Hukuki kaynakları bulma',
                'Dilekçe taslağını hazırlama',
              ].map((item, index) => (
                <div key={item} className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/25 px-3 py-2.5">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${index === 1 ? 'bg-primary/10 text-primary' : 'bg-background text-muted-foreground border border-border/70'}`}>
                    {index + 1}
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </Card>

          <div>
            <h2 className="mb-4 font-serif text-xl font-semibold">Hızlı erişim</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <QuickLink href="/isler" icon={<Layers className="h-5 w-5 text-primary" />} title="Tüm işler" desc="Taslak ve devam eden dosyalar" />
              <QuickLink href="/kaynak-yonetimi" icon={<FileText className="h-5 w-5 text-primary" />} title="Kaynak yönetimi" desc="Mevzuat ve içtihat" />
              <QuickLink href="/api-anahtarlari" icon={<Activity className="h-5 w-5 text-primary" />} title="MCP token" desc="Ajan erişimi için" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value, detail }: { label: string; value?: string; detail: string }) {
  return (
    <Card className="surface-panel shadow-none">
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="font-serif text-3xl">
          {value ?? <span className="text-muted-foreground">—</span>}
        </CardTitle>
        <CardDescription className="pt-1 text-xs">{detail}</CardDescription>
      </CardHeader>
    </Card>
  );
}

function QuickLink({ href, icon, title, desc }: { href: string; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <Link href={href} className="group surface-panel flex items-center gap-3 p-4 shadow-none transition-all hover:border-primary/20 hover:shadow-sm">
      {icon}
      <div className="flex-1">
        <p className="font-serif text-sm font-medium">{title}</p>
        <p className="font-sans text-xs text-muted-foreground">{desc}</p>
      </div>
      <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

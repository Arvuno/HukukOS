'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Briefcase, KeyRound, LayoutDashboard, Library, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

type Item = { href: string; icon: React.ComponentType<{ className?: string }>; key: 'pano' | 'isler' | 'kaynakYonetimi' | 'ayarlar' | 'apiAnahtarlari' };

const items: Item[] = [
  { href: '/pano', icon: LayoutDashboard, key: 'pano' },
  { href: '/isler', icon: Briefcase, key: 'isler' },
  { href: '/kaynak-yonetimi', icon: Library, key: 'kaynakYonetimi' },
  { href: '/ayarlar', icon: Settings, key: 'ayarlar' },
  { href: '/api-anahtarlari', icon: KeyRound, key: 'apiAnahtarlari' },
];

export function Sidebar() {
  const pathname = usePathname();
  const t = useTranslations('Sidebar');
  const tApp = useTranslations('AppShell');

  return (
    <aside
      aria-label={t('navLabel')}
      className="hidden w-60 shrink-0 border-r border-border bg-card md:flex md:flex-col"
    >
      <div className="flex h-14 items-center border-b border-border px-4">
        <Link href="/pano" className="flex items-center gap-2 font-serif text-base font-semibold">
          <span aria-hidden className="inline-block h-5 w-5 rounded-sm bg-primary" />
          {tApp('brand')}
        </Link>
      </div>
      <nav aria-label={t('navLabel')} className="flex-1 space-y-1 overflow-y-auto p-2 font-sans text-sm">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              data-active={active}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-2 rounded-md px-3 py-2 text-foreground/80 transition-colors hover:bg-muted',
                active && 'bg-muted font-medium text-foreground',
              )}
            >
              <item.icon className="h-4 w-4" aria-hidden />
              {t(item.key)}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border p-3 font-sans text-[10px] uppercase tracking-wider text-muted-foreground">
        {tApp('version')}
      </div>
    </aside>
  );
}

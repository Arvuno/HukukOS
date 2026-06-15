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
      className="hidden w-64 shrink-0 border-r border-border/70 bg-sidebar-background md:flex md:flex-col"
    >
      <div className="legal-grid flex min-h-16 items-center border-b border-border/70 px-5">
        <Link href="/pano" className="flex items-center gap-3 font-serif text-lg font-semibold">
          <span aria-hidden className="inline-block h-6 w-6 rounded-md bg-primary" />
          <span className="leading-none">{tApp('brand')}</span>
        </Link>
      </div>
      <nav aria-label={t('navLabel')} className="flex-1 space-y-1 overflow-y-auto p-3 font-sans text-sm">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              data-active={active}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-3 text-foreground/80 transition-colors hover:bg-sidebar-accent',
                active && 'bg-sidebar-accent font-medium text-foreground',
              )}
            >
              <item.icon className="h-4 w-4" aria-hidden />
              {t(item.key)}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border/70 p-4 font-sans text-[10px] uppercase tracking-wider text-muted-foreground">
        {tApp('version')}
      </div>
    </aside>
  );
}

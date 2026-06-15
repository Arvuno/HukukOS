'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Briefcase, KeyRound, LayoutDashboard, Library, Menu, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

type Item = { href: string; icon: React.ComponentType<{ className?: string }>; key: 'pano' | 'isler' | 'kaynakYonetimi' | 'ayarlar' | 'apiAnahtarlari' };

const items: Item[] = [
  { href: '/pano', icon: LayoutDashboard, key: 'pano' },
  { href: '/isler', icon: Briefcase, key: 'isler' },
  { href: '/kaynak-yonetimi', icon: Library, key: 'kaynakYonetimi' },
  { href: '/ayarlar', icon: Settings, key: 'ayarlar' },
  { href: '/api-anahtarlari', icon: KeyRound, key: 'apiAnahtarlari' },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const t = useTranslations('Sidebar');
  const tApp = useTranslations('AppShell');

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={tApp('openMenu')} className="md:hidden">
          <Menu className="h-5 w-5" aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0">
        <SheetHeader className="legal-grid border-b border-border/70 px-4 py-4">
          <SheetTitle className="font-serif text-base">
            <span aria-hidden className="mr-2 inline-block h-4 w-4 rounded-sm bg-primary align-middle" />
            {tApp('brand')}
          </SheetTitle>
        </SheetHeader>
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
                  'flex items-center gap-3 rounded-xl px-3 py-3 text-foreground/80 transition-colors hover:bg-muted',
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
      </SheetContent>
    </Sheet>
  );
}

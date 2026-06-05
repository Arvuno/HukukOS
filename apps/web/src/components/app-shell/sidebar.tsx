'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase, KeyRound, LayoutDashboard, Library, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

const items = [
  { href: '/pano', label: 'Pano', icon: LayoutDashboard },
  { href: '/isler', label: 'İşler', icon: Briefcase },
  { href: '/kaynak-yonetimi', label: 'Kaynak Yönetimi', icon: Library },
  { href: '/ayarlar', label: 'Ayarlar', icon: Settings },
  { href: '/api-anahtarlari', label: 'API Anahtarları', icon: KeyRound },
] as const;

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Yan menü"
      className="hidden w-60 shrink-0 border-r border-border bg-card md:flex md:flex-col"
    >
      <div className="flex h-14 items-center border-b border-border px-4">
        <Link href="/pano" className="flex items-center gap-2 font-serif text-base font-semibold">
          <span aria-hidden className="inline-block h-5 w-5 rounded-sm bg-primary" />
          HukukOS
        </Link>
      </div>
      <nav aria-label="Yan menü" className="flex-1 space-y-1 overflow-y-auto p-2 font-sans text-sm">
        {items.map((item) => {
          // Match exact route OR any nested path. Works for trailing slashes
          // and for nested routes (e.g. /pano/abc). Does NOT match prefix
          // collisions like /isler matching /islerim-yok because of the
          // trailing-slash guard.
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
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border p-3 font-sans text-[10px] uppercase tracking-wider text-muted-foreground">
        v0.2.0 · Taslak
      </div>
    </aside>
  );
}

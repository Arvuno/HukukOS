'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase, KeyRound, LayoutDashboard, Library, Menu, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const items = [
  { href: '/pano', label: 'Pano', icon: LayoutDashboard },
  { href: '/isler', label: 'İşler', icon: Briefcase },
  { href: '/kaynak-yonetimi', label: 'Kaynak Yönetimi', icon: Library },
  { href: '/ayarlar', label: 'Ayarlar', icon: Settings },
  { href: '/api-anahtarlari', label: 'API Anahtarları', icon: KeyRound },
] as const;

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close the sheet whenever the route changes.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Menüyü aç"
          className="md:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0">
        <SheetHeader className="border-b border-border px-4 py-3">
          <SheetTitle className="font-serif text-base">
            <span aria-hidden className="mr-2 inline-block h-4 w-4 rounded-sm bg-primary align-middle" />
            HukukOS
          </SheetTitle>
        </SheetHeader>
        <nav
          aria-label="Yan menü"
          className="flex-1 space-y-1 overflow-y-auto p-2 font-sans text-sm"
        >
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
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border p-3 font-sans text-[10px] uppercase tracking-wider text-muted-foreground">
          v0.2.0 · Taslak
        </div>
      </SheetContent>
    </Sheet>
  );
}

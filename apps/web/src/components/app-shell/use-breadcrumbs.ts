'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
import type { Crumb } from './breadcrumb';

const map: Record<string, Crumb> = {
  '/pano': { href: '/pano', label: 'Pano' },
  '/isler': { href: '/isler', label: 'İşler' },
  '/isler/yeni': { href: '/isler/yeni', label: 'Yeni iş' },
  '/kaynak-yonetimi': { href: '/kaynak-yonetimi', label: 'Kaynak Yönetimi' },
  '/ayarlar': { href: '/ayarlar', label: 'Ayarlar' },
  '/api-anahtarlari': { href: '/api-anahtarlari', label: 'API Anahtarları' },
};

export function useBreadcrumbs(): Crumb[] {
  const pathname = usePathname();
  return useMemo(() => {
    const crumbs: Crumb[] = [{ href: '/pano', label: 'Pano' }];
    const segments = pathname.split('/').filter(Boolean);
    let acc = '';
    for (const seg of segments) {
      acc += '/' + seg;
      if (map[acc]) {
        crumbs.push(map[acc]!);
      } else if (acc.startsWith('/isler/')) {
        // dynamic matter id
        if (crumbs.find((c) => c.label === 'İşler') == null) {
          crumbs.push({ href: '/isler', label: 'İşler' });
        }
        crumbs.push({ label: seg.slice(0, 8) + (seg.length > 8 ? '…' : '') });
      } else {
        crumbs.push({ label: seg });
      }
    }
    return crumbs;
  }, [pathname]);
}

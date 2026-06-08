'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileText, Folder, History, Layers, Scale, Settings2, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMode } from '@/lib/mode';
import { useDocumentsForMatter } from '@/lib/hooks';
import { Badge } from '@/components/ui/badge';

interface Props { matterId: string }

export function MatterNav({ matterId }: Props) {
  const pathname = usePathname();
  const { isLawyer } = useMode();
  const docs = useDocumentsForMatter(matterId);

  const items = [
    { href: `/isler/${matterId}`, label: 'Genel', icon: Layers },
    { href: `/isler/${matterId}/intake`, label: 'Bilgi toplama', icon: Sparkles },
    { href: `/isler/${matterId}/taslak`, label: 'Taslak', icon: FileText },
    { href: `/isler/${matterId}/akis`, label: 'Ajan akışı', icon: History },
    { href: `/isler/${matterId}/kaynaklar`, label: 'Kaynaklar', icon: Folder },
    { href: `/isler/${matterId}/ictihat`, label: 'İçtihat', icon: Scale },
  ];

  return (
    <nav aria-label="İş navigasyonu" className="flex h-full w-60 shrink-0 flex-col border-r border-border bg-card p-3 font-sans text-sm">
      <p className="px-2 pb-2 text-xs uppercase tracking-wider text-muted-foreground">Bölümler</p>
      <ul className="space-y-0.5">
        {items.map((it) => {
          const active = pathname === it.href;
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                data-active={active}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2 rounded-md px-2 py-1.5 text-foreground/80 hover:bg-muted',
                  active && 'bg-muted font-medium text-foreground',
                )}
              >
                <it.icon className="h-4 w-4" aria-hidden />
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 px-2 pb-2 text-xs uppercase tracking-wider text-muted-foreground">Belgeler</p>
      <ul className="space-y-0.5">
        {docs.data?.map((d) => (
          <li key={d.id}>
            <Link
              href={`/isler/${matterId}/belge/${d.id}`}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-foreground/80 hover:bg-muted"
            >
              <FileText className="h-4 w-4" aria-hidden />
              <span className="flex-1 truncate">{d.title}</span>
              <Badge variant="outline" className="font-mono text-[10px]">v{d.version}</Badge>
            </Link>
          </li>
        ))}
      </ul>

      {isLawyer && (
        <>
          <p className="mt-4 px-2 pb-2 text-xs uppercase tracking-wider text-muted-foreground">Şablon</p>
          <Link
            href={`/isler/${matterId}`}
            className="flex items-center gap-2 rounded-md border border-dashed border-border px-2 py-2 text-foreground/70 hover:bg-muted"
          >
            <Settings2 className="h-4 w-4" aria-hidden />
            <span className="flex-1 truncate text-xs">Şablon seç / farkı gör</span>
          </Link>
        </>
      )}
    </nav>
  );
}

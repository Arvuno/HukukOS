import Link from 'next/link';
import { ThemeToggle } from '@/components/app-shell/theme-toggle';
import { Button } from '@/components/ui/button';

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-serif text-lg font-semibold">
          <span aria-hidden className="inline-block h-6 w-6 rounded-md bg-primary" />
          HukukOS
        </Link>
        <nav className="hidden items-center gap-8 font-sans text-sm text-muted-foreground md:flex">
          <a href="#ozellikler" className="hover:text-foreground">Özellikler</a>
          <a href="#avukatlar" className="hover:text-foreground">Avukatlar için</a>
          <a href="#vatandaslar" className="hover:text-foreground">Vatandaşlar için</a>
          <a href="#guvenlik" className="hover:text-foreground">Güvenlik</a>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild size="sm" variant="ghost">
            <Link href="/giris">Giriş</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/giris">Başla</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

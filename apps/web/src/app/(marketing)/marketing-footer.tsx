import Link from 'next/link';

export function MarketingFooter() {
  return (
    <footer className="mt-auto border-t border-border/70 bg-muted/20">
      <div className="container grid gap-8 py-14 font-sans text-sm md:grid-cols-4">
        <div>
          <p className="flex items-center gap-2 font-serif text-base font-semibold">
            <span aria-hidden className="inline-block h-4 w-4 rounded-sm bg-primary" />
            HukukOS
          </p>
          <p className="mt-3 max-w-xs leading-relaxed text-muted-foreground">
            Türk hukuku için kaynak temelli taslak altyapısı.
          </p>
        </div>
        <div>
          <h2 className="font-medium text-foreground">Ürün</h2>
          <ul className="mt-3 space-y-2 text-muted-foreground">
            <li><Link href="/pano" className="transition-colors hover:text-foreground">Pano</Link></li>
            <li><Link href="/isler" className="transition-colors hover:text-foreground">İşler</Link></li>
            <li><Link href="/kaynak-yonetimi" className="transition-colors hover:text-foreground">Kaynak Yönetimi</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="font-medium text-foreground">Geliştirici</h2>
          <ul className="mt-3 space-y-2 text-muted-foreground">
            <li><Link href="/api-anahtarlari" className="transition-colors hover:text-foreground">API Anahtarları</Link></li>
            <li><a href="#mcp" className="transition-colors hover:text-foreground">MCP Sunucusu</a></li>
          </ul>
        </div>
        <div>
          <h2 className="font-medium text-foreground">Hukuki</h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            HukukOS bir taslak üretim aracıdır. Üretilen belgeler hukuki tavsiye yerine geçmez;
            bir avukat tarafından incelenmelidir.
          </p>
        </div>
      </div>
      <div className="border-t border-border">
        <p className="container py-5 text-center text-xs text-muted-foreground">
          © 2026 HukukOS — Açık kaynak modüler mimari.
        </p>
      </div>
    </footer>
  );
}

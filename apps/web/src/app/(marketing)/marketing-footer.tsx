import Link from 'next/link';

export function MarketingFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-muted/40">
      <div className="container grid gap-8 py-12 font-sans text-sm md:grid-cols-4">
        <div>
          <p className="font-serif text-base font-semibold">HukukOS</p>
          <p className="mt-2 max-w-xs text-muted-foreground">
            Türk hukuku için kaynak temelli taslak altyapısı.
          </p>
        </div>
        <div>
          <h2 className="font-medium">Ürün</h2>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            <li><Link href="/pano">Pano</Link></li>
            <li><Link href="/isler">İşler</Link></li>
            <li><Link href="/kaynak-yonetimi">Kaynak Yönetimi</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="font-medium">Geliştirici</h2>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            <li><Link href="/api-anahtarlari">API Anahtarları</Link></li>
            <li><a href="#mcp">MCP Sunucusu</a></li>
          </ul>
        </div>
        <div>
          <h2 className="font-medium">Hukuki</h2>
          <p className="mt-2 text-muted-foreground">
            HukukOS bir taslak üretim aracıdır. Üretilen belgeler hukuki tavsiye yerine geçmez;
            bir avukat tarafından incelenmelidir.
          </p>
        </div>
      </div>
      <div className="border-t border-border">
        <p className="container py-4 text-center text-xs text-muted-foreground">
          © 2026 HukukOS — Açık kaynak modüler mimari.
        </p>
      </div>
    </footer>
  );
}

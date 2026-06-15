import { ShieldCheck, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export function SafetySection() {
  return (
    <section id="guvenlik" className="border-y border-border/70 bg-muted/20 py-20">
      <div className="container">
        <div className="max-w-2xl">
          <p className="eyebrow">Güvenli sınırlar</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight md:text-4xl">
            Güvenli sınırlar, her zaman.
          </h2>
          <p className="mt-3 text-muted-foreground">
            HukukOS bir taslak üretim aracıdır. Üretilen hiçbir belge nihai hukuki tavsiye
            değildir; bir avukat tarafından incelenmeden kullanılmamalıdır.
          </p>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <Card className="surface-panel transition-colors hover:border-primary/20">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/8 text-primary">
                  <ShieldCheck className="h-[18px] w-[18px]" aria-hidden />
                </div>
                <div>
                  <CardTitle className="text-base">Taslak işareti</CardTitle>
                  <CardDescription>Her belgenin üstünde görünür taslak bandı.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="font-sans text-sm leading-relaxed text-foreground/70">
              Üretilen her belgenin başlığında "Taslak — inceleme gerektirir" bandı yer
              alır. Vatandaş modunda ek olarak "Hukuki tavsiye değildir" uyarısı görünür.
            </CardContent>
          </Card>
          <Card className="surface-panel transition-colors hover:border-warning/30">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-warning/10 text-warning">
                  <AlertTriangle className="h-[18px] w-[18px]" aria-hidden />
                </div>
                <div>
                  <CardTitle className="text-base">Uydurma alıntı yok</CardTitle>
                  <CardDescription>Alıntılar yalnızca doğrulanmış kaynaklardan gelir.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="font-sans text-sm leading-relaxed text-foreground/70">
              Sistem bir kaynağa ulaşamıyorsa, o iddia için taslağı ya boş bırakır ya da
              avukatın doldurması için açıkça işaretler.
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

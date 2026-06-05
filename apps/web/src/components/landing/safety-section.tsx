import { ShieldCheck, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export function SafetySection() {
  return (
    <section id="guvenlik" className="container py-16">
      <h2 className="font-serif text-3xl font-semibold tracking-tight">Güvenli sınırlar, her zaman.</h2>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        HukukOS bir taslak üretim aracıdır. Üretilen hiçbir belge nihai hukuki tavsiye
        değildir; bir avukat tarafından incelenmeden kullanılmamalıdır.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <ShieldCheck className="h-5 w-5" aria-hidden />
              <CardTitle>Taslak işareti</CardTitle>
            </div>
            <CardDescription>Her belgenin üstünde görünür taslak bandı.</CardDescription>
          </CardHeader>
          <CardContent className="font-sans text-sm text-foreground/80">
            Üretilen her belgenin başlığında "Taslak — inceleme gerektirir" bandı yer
            alır. Vatandaş modunda ek olarak "Hukuki tavsiye değildir" uyarısı görünür.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5 text-warning" aria-hidden />
              <CardTitle>Uydurma alıntı yok</CardTitle>
            </div>
            <CardDescription>Alıntılar yalnızca doğrulanmış kaynaklardan gelir.</CardDescription>
          </CardHeader>
          <CardContent className="font-sans text-sm text-foreground/80">
            Sistem bir kaynağa ulaşamıyorsa, o iddia için taslağı ya boş bırakır ya da
            avukatın doldurması için açıkça işaretler.
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { BookMarked } from 'lucide-react';

export function SourceGroundedSection() {
  return (
    <section id="kaynaklar" className="bg-muted/40 py-16">
      <div className="container grid items-start gap-8 md:grid-cols-2">
        <div>
          <h2 className="font-serif text-3xl font-semibold tracking-tight">Her iddia bir kaynağa bağlı.</h2>
          <p className="mt-3 max-w-prose text-muted-foreground">
            Taslak metinlerdeki her hukuki iddia, gerçek bir mevzuat, içtihat veya makaleye
            dayanır. Alıntıya tıkladığınızda ilgili maddeyi, mahkeme kararını veya kaynağı
            doğrudan açarsınız. Sistem uydurma referans üretmez.
          </p>
          <ul className="mt-6 space-y-2 font-sans text-sm text-foreground/80">
            <li>· Madde referansı, mahkeme kararı no veya kaynak başlığı</li>
            <li>· Her alıntı için güven düzeyi (yüksek / orta / düşük)</li>
            <li>· Alıntıya tıklayınca belgenin ilgili yerine atlar</li>
          </ul>
        </div>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <BookMarked className="h-5 w-5" aria-hidden />
              <CardTitle>Örnek alıntı</CardTitle>
            </div>
            <CardDescription>6098 sayılı TBK · m.417</CardDescription>
          </CardHeader>
          <CardContent>
            <blockquote className="border-l-2 border-primary/40 pl-4 font-serif italic text-foreground/80">
              "Belirsiz süreli hizmet sözleşmesinin feshinden önce, bildirim süresi kadar beklenir."
            </blockquote>
            <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-success px-2.5 py-1 font-sans text-xs text-success-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-success-foreground" /> Yüksek güven
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

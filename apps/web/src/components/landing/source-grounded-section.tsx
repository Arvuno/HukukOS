import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { BookMarked, CheckCircle2 } from 'lucide-react';

export function SourceGroundedSection() {
  return (
    <section id="kaynaklar" className="border-y border-border/70 bg-muted/20 py-20">
      <div className="container grid items-start gap-10 md:grid-cols-2">
        <div>
          <p className="eyebrow">Kaynak zekası</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight md:text-4xl">
            Her iddia bir kaynağa bağlı.
          </h2>
          <p className="mt-4 max-w-prose leading-relaxed text-muted-foreground">
            Taslak metinlerdeki her hukuki iddia, gerçek bir mevzuat, içtihat veya makaleye
            dayanır. Alıntıya tıkladığınızda ilgili maddeyi, mahkeme kararını veya kaynağı
            doğrudan açarsınız. Sistem uydurma referans üretmez.
          </p>
          <ul className="mt-8 space-y-3 font-sans text-sm">
            {[
              'Madde referansı, mahkeme kararı no veya kaynak başlığı',
              'Her alıntı için güven düzeyi (yüksek / orta / düşük)',
              'Alıntıya tıklayınca belgenin ilgili yerine atlar',
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" aria-hidden />
                <span className="text-foreground/80">{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <Card className="surface-panel overflow-hidden shadow-none">
          <CardHeader className="border-b border-border/50 bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/8 text-primary">
                <BookMarked className="h-[18px] w-[18px]" aria-hidden />
              </div>
              <div>
                <CardTitle className="text-base">Örnek alıntı</CardTitle>
                <CardDescription className="font-mono text-xs">6098 sayılı TBK · m.417</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            <blockquote className="border-l-2 border-primary/30 pl-4 font-serif text-base italic leading-relaxed text-foreground/80">
              "Belirsiz süreli hizmet sözleşmesinin feshinden önce, bildirim süresi kadar beklenir."
            </blockquote>
            <div className="mt-4 flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 font-sans text-xs font-medium text-success">
                <span className="h-1.5 w-1.5 rounded-full bg-current" /> Yüksek güven
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/8 px-2.5 py-1 font-sans text-xs font-medium text-primary">
                Resmi kaynak
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

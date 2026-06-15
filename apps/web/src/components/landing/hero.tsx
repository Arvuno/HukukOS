import Link from 'next/link';
import { ArrowRight, Scale, ShieldCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function Hero() {
  return (
    <section className="container relative py-16 md:py-24">
      <div className="surface-panel legal-grid relative overflow-hidden px-6 py-10 md:px-10 md:py-14">
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -top-28 right-0 h-[420px] w-[420px] rounded-full bg-primary/[0.05] blur-3xl" />
          <div className="absolute -bottom-24 left-[-5%] h-[280px] w-[280px] rounded-full bg-accent/25 blur-3xl" />
        </div>
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.1fr)_360px]">
          <div className="animate-fade-in-up">
            <p className="eyebrow">Kaynak temelli hukuki çalışma alanı</p>
            <h1 className="mt-5 max-w-4xl text-balance font-serif text-4xl font-semibold leading-[1.02] tracking-tight md:text-6xl lg:text-7xl">
              Ciddi hukuki dosyalar için tasarlanmış
              <span className="block text-primary">ajan çalışma yüzeyi.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
              HukukOS, vatandaştan gelen anlatımı yapılandırır, eksik delilleri işaretler,
              mevzuat ve içtihat dayanaklarını toplar, taslağı denetlenebilir biçimde hazırlar.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="h-12 px-6 text-base">
                <Link href="/giris">
                  Çalışmayı başlat <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary" className="h-12 px-6 text-base">
                <Link href="/isler">İşlerimi gör</Link>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-2">
              <span className="legal-kicker"><ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Resmi ve denetlenebilir kaynak zinciri</span>
              <span className="legal-kicker"><Scale className="h-3.5 w-3.5" aria-hidden /> Avukat denetimi ve override kontrolleri</span>
              <span className="legal-kicker"><Sparkles className="h-3.5 w-3.5" aria-hidden /> Ajan adımları görünür ilerleme ile</span>
            </div>
          </div>

          <div className="surface-muted animate-fade-in-up p-5 [animation-delay:120ms]">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div>
                <p className="eyebrow">Canlı ajan oturumu</p>
                <h2 className="mt-1 font-serif text-xl font-semibold">İş akışı özeti</h2>
              </div>
              <span className="rounded-full bg-success/10 px-2.5 py-1 text-[11px] text-success">Aktif</span>
            </div>
            <ol className="mt-5 space-y-3">
              {[
                'Sorununuzu anlama',
                'Olguları çıkarma',
                'Eksik bilgileri denetleme',
                'Hukuki kaynakları bulma',
                'İçtihatları bulma',
                'Dilekçeyi hazırlama',
              ].map((item, index) => (
                <li key={item} className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/80 px-3 py-3">
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] ${
                    index < 3 ? 'bg-success/10 text-success' : index === 3 ? 'bg-primary/10 text-primary animate-float-y' : 'bg-muted text-muted-foreground'
                  }`}>
                    {index + 1}
                  </span>
                  <span className="text-sm">{item}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Her adımın nedeni açıklanır; kullanılan kaynaklar belge ve alıntı seviyesinde izlenir.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

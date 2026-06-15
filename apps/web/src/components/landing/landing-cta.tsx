import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';

export function LandingCTA() {
  return (
    <section className="container py-24 text-center">
      <div className="surface-panel legal-grid overflow-hidden px-6 py-10 md:px-10 md:py-12">
        <p className="eyebrow">Çalışmayı başlat</p>
        <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight md:text-4xl">
          Hukuki işleriniz için denetlenebilir bir başlangıç noktası.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
          Taslak üretiminden kaynak doğrulamaya, ajan iş akışlarından MCP entegrasyonuna kadar
          HukukOS açık ve izlenebilir bir çalışma düzeni sunar.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg" className="h-12 px-8 text-base">
            <Link href="/giris">Başla <ArrowRight className="ml-2 h-4 w-4" aria-hidden /></Link>
          </Button>
          <Button asChild size="lg" variant="secondary" className="h-12 px-8 text-base">
            <Link href="/isler">İşleri gör</Link>
          </Button>
        </div>
        <p className="mt-8 font-sans text-xs text-muted-foreground">
          Taslaklar hukuki tavsiye değildir. Bir avukatın değerlendirmesi gereklidir.
        </p>
      </div>
    </section>
  );
}

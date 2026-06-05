import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function Hero() {
  return (
    <section className="container py-20 md:py-28">
      <p className="font-sans text-xs uppercase tracking-[0.2em] text-muted-foreground">
        Hukuki altyapı · v0.2
      </p>
      <h1 className="mt-4 max-w-4xl text-balance font-serif text-4xl font-semibold leading-[1.1] tracking-tight md:text-6xl">
        HukukOS — <span className="text-primary">Kaynak temelli</span> hukuki taslak altyapısı.
      </h1>
      <p className="mt-6 max-w-2xl text-pretty font-serif text-lg text-muted-foreground md:text-xl">
        Vatandaşlar için anlaşılır dilekçe taslakları, avukatlar için kaynak denetlenebilir
        iş akışları. Her iddia bir kaynağa bağlı; her taslak bir avukatın incelemesinden geçer.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Button asChild size="lg">
          <Link href="/giris">
            Taslak sorgu başlat <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/isler">İşlerimi gör</Link>
        </Button>
      </div>
      <p className="mt-6 max-w-xl font-sans text-xs text-muted-foreground">
        Taslaklar hukuki tavsiye değildir. Bir avukata danışın.
      </p>
    </section>
  );
}

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';

export function LandingCTA() {
  return (
    <section className="container py-20 text-center">
      <h2 className="font-serif text-3xl font-semibold tracking-tight md:text-4xl">
        Hukuki işleriniz için sağlam bir temel.
      </h2>
      <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
        Taslak üretiminden kaynak doğrulamaya, ajan iş akışlarından MCP entegrasyonuna —
        HukukOS açık ve denetlenebilir bir altyapı sunar.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/giris">Başla <ArrowRight className="ml-2 h-4 w-4" aria-hidden /></Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/isler">İşleri gör</Link>
        </Button>
      </div>
    </section>
  );
}

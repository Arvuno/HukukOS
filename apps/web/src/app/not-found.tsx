import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="container flex min-h-[60vh] flex-col items-center justify-center gap-4 py-16 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">404</p>
      <h1 className="font-serif text-4xl font-semibold">Bu sayfa bulunamadı</h1>
      <p className="max-w-md text-muted-foreground">Aradığınız sayfa taşınmış veya hiç var olmamış olabilir.</p>
      <Button asChild>
        <Link href="/">Ana sayfaya dön</Link>
      </Button>
    </div>
  );
}

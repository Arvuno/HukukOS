import { Scale, UserRound } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

interface Audience {
  id: string;
  title: string;
  for: string;
  bullets: string[];
  icon: React.ReactNode;
}

const audiences: Audience[] = [
  {
    id: 'vatandaslar',
    title: 'Vatandaşlar için',
    for: 'CIMER, KVKK, tüketici hakem heyeti gibi başvurularda rehber.',
    bullets: [
      'Sade dille ne yapmak istediğinizi anlatın.',
      'Sistem sizin için uygun dilekçeyi seçsin ve taslak oluştursun.',
      '"Hazırlamanız gerekenler" listesi ile başvurunuzu tamamlayın.',
    ],
    icon: <UserRound className="h-5 w-5" aria-hidden />,
  },
  {
    id: 'avukatlar',
    title: 'Avukatlar için',
    for: 'Müvekkil dosyalarınızı yapılandırılmış iş akışlarıyla yönetin.',
    bullets: [
      'Her hukuki iddia bir kaynağa bağlıdır; alıntıya tıklayın, kaynağı açın.',
      'Şablon varyantları arasında farkları görün, ihtiyacınız olana geçin.',
      'Taslak versiyonları arasında kıyaslama, inceleme notları, gözden geçirme akışı.',
    ],
    icon: <Scale className="h-5 w-5" aria-hidden />,
  },
];

export function AudienceSection() {
  return (
    <section id="vatandaslar" className="container py-20">
      <p className="eyebrow">Kullanım bağlamları</p>
      <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight md:text-4xl">
        İki farklı kullanıcı, tek temel.
      </h2>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        Modu değiştirdiğinizde HukukOS sizinle konuşma biçimini değiştirir; altyapı aynı kalır.
      </p>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {audiences.map((a) => (
          <Card key={a.id} id={a.id === 'avukatlar' ? 'avukatlar' : undefined} className="surface-panel transition-colors hover:border-primary/20">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/8 text-primary">
                  {a.icon}
                </div>
                <div>
                  <CardTitle>{a.title}</CardTitle>
                  <CardDescription className="mt-0.5">{a.for}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 font-sans text-sm">
                {a.bullets.map((b, i) => (
                  <li key={i} className="flex gap-3">
                    <span aria-hidden className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-primary/60" />
                    <span className="leading-relaxed">{b}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

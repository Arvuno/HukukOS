import { BookOpen, GitBranch, Layers, MessageSquare, ShieldCheck, Workflow } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

const features = [
  { icon: BookOpen, title: 'Kaynak temelli', desc: 'Her hukuki iddia gerçek bir kaynaktan alınmış alıntıya bağlıdır. Uydurma alıntı yapılmaz.' },
  { icon: Workflow, title: 'İş akışı birinci sınıf', desc: 'Kullanıcı niyeti adımlara ayrılır; her adım kaynaklara dayandırılır.' },
  { icon: Layers, title: 'Modüler mimari', desc: 'Web, API ve worker ayrı ayrı dağıtılabilir. Hukuki mantık UI\'a sızmaz.' },
  { icon: MessageSquare, title: 'MCP uyumlu', desc: 'Claude, Claude Code ve diğer ajanlar için yerleşik Model Context Protocol sunucusu.' },
  { icon: GitBranch, title: 'Güncellenebilir kaynaklar', desc: 'Mevzuat, içtihat ve içtihat birleştirme kararları adaptörler arkasındadır.' },
  { icon: ShieldCheck, title: 'Güvenli sınırlar', desc: 'Üretilen her belge taslaktır. Hukuki tavsiye yerine geçmez; bir avukat tarafından incelenmelidir.' },
];

export function FeatureGrid() {
  return (
    <section id="ozellikler" className="container py-20">
      <div className="max-w-2xl">
        <p className="eyebrow">Çalışma yüzeyi ilkeleri</p>
        <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight md:text-4xl">
          Altyapının temel taşları.
        </h2>
        <p className="mt-3 text-muted-foreground">
          HukukOS, kaynak doğrulama ve taslak üretimi için tasarlanmış modüler bir altyapıdır.
        </p>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f, i) => (
          <Card
            key={f.title}
            className="surface-panel group relative overflow-hidden p-1 shadow-none transition-colors hover:border-primary/20 hover:bg-primary/[0.02]"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/8 text-primary transition-colors group-hover:bg-primary/12">
                  <f.icon className="h-[18px] w-[18px]" aria-hidden />
                </div>
                <CardTitle className="text-base">{f.title}</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-sm leading-relaxed text-foreground/70">{f.desc}</CardDescription>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

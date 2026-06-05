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
    <section id="ozellikler" className="container py-16">
      <h2 className="font-serif text-3xl font-semibold tracking-tight">Altyapının temel taşları.</h2>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => (
          <Card key={f.title}>
            <CardHeader>
              <div className="flex items-center gap-2 text-primary">
                <f.icon className="h-5 w-5" aria-hidden />
                <CardTitle className="text-base">{f.title}</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-foreground/80">{f.desc}</CardDescription>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

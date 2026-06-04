import { Link } from 'react-router-dom';
import { Button, Card, DraftNotice } from '@hukukos/ui';

export function LandingPage() {
  return (
    <div className="space-y-12">
      <section className="py-12">
        <DraftNotice />
        <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Türk hukuku için <span className="text-accent">modüler bir işletim sistemi</span>.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-neutral-700 dark:text-neutral-300">
          HukukOS; vatandaşlar, avukatlar ve harici ajanlar için yapılandırılmış hukuk iş akışları sağlar. Üretilen her çıktı
          kaynağına, şablonuna ve akıl yürütme adımlarına kadar izlenebilir.
        </p>
        <div className="mt-8 flex gap-3">
          <Link to="/draft">
            <Button>Taslak Sorgu Başlat</Button>
          </Link>
          <Link to="/templates">
            <Button variant="secondary">Şablonları İncele</Button>
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card title="Modüler" description="Her paket tek bir sorumluluk taşır.">
          Web, API ve worker ayrı ayrı dağıtılabilir. Hukuki mantık UI'a sızmaz.
        </Card>
        <Card title="Güncellenebilir Kaynaklar" description="Mevzuat, içtihat ve içtihat birleştirme kararları.">
          Yasal kaynaklar adaptörler arkasındadır. Değişen mevzuat, kod değişikliği olmadan takip edilebilir.
        </Card>
        <Card title="MCP Uyumlu" description="Claude, Claude Code ve diğer ajanlar için.">
          Yerleşik Model Context Protocol sunucusu, HukukOS araçlarını harici ajanlara açar.
        </Card>
        <Card title="Ajan Hazır" description="İş akışları birinci sınıf vatandaştır.">
          Bir kullanıcı niyeti adımlara ayrılır, her adım kaynaklara dayandırılır.
        </Card>
        <Card title="Kaynak Temelli" description="Alıntılar doğrulanabilir.">
          Her hukuki iddia, gerçek bir kaynaktan alınmış bir alıntıya bağlanır. Uydurma alıntı yapılmaz.
        </Card>
        <Card title="Güvenli Sınırlar" description="Taslak. Hepsi bu.">
          Üretilen her belge taslaktır. Hukuki tavsiye yerine geçmez; bir avukat tarafından incelenmelidir.
        </Card>
      </section>
    </div>
  );
}

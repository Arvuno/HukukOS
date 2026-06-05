import { LegalSourcesTable } from './legal-sources-table';

export const metadata = { title: 'Kaynak Yönetimi' };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Kaynak Yönetimi</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">
          Hukuki kaynaklar — mevzuat, içtihat, içtihat birleştirme kararları.
        </p>
      </div>
      <LegalSourcesTable />
    </div>
  );
}

import { MattersTable } from './matters-table';

export const metadata = { title: 'İşler' };

export default function MattersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">İşler</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">
          Tüm dilekçe ve dosyalarınız. Bir işe tıklayın.
        </p>
      </div>
      <MattersTable />
    </div>
  );
}

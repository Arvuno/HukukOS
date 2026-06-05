import { SettingsForm } from './settings-form';

export const metadata = { title: 'Ayarlar' };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Ayarlar</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">Profil, mod ve bildirim tercihleri.</p>
      </div>
      <SettingsForm />
    </div>
  );
}

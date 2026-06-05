import { WizardForm } from './wizard-form';

export const metadata = { title: 'Yeni iş' };

export default function NewMatterPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Yeni iş</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">
          Birkaç adımda işinizi oluşturun. Taslak otomatik kaydedilir.
        </p>
      </div>
      <WizardForm />
    </div>
  );
}

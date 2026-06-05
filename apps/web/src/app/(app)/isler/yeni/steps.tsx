import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { WizardFormData } from './wizard-form';

const workflows = [
  { value: 'is-akdi-feshi', label: 'İş akdi feshi' },
  { value: 'kira-tahliye', label: 'Kira tahliye' },
  { value: 'tuketici-sikayeti', label: 'Tüketici şikayeti' },
  { value: 'idari-itiraz', label: 'İdari itiraz' },
  { value: 'cimer', label: 'CİMER başvurusu' },
];

const domains: Record<string, string> = {
  'is-akdi-feshi': 'is-hukuku',
  'kira-tahliye': 'borclar-hukuku',
  'tuketici-sikayeti': 'tuketici-hukuku',
  'idari-itiraz': 'idare-hukuku',
  cimer: 'idare-hukuku',
};

export function StepBasics({ data, set }: { data: WizardFormData; set: (next: Partial<WizardFormData>) => void }) {
  return (
    <div className="space-y-4 font-sans">
      <div className="space-y-1.5">
        <Label htmlFor="title">İşin başlığı</Label>
        <Input id="title" value={data.title} onChange={(e) => set({ title: e.target.value })} placeholder="Örn: İş akdi feshi — işe iade" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="workflow">İş akışı</Label>
        <Select value={data.workflowType} onValueChange={(v) => set({ workflowType: v, domain: domains[v] ?? '' })}>
          <SelectTrigger id="workflow"><SelectValue placeholder="Seçiniz" /></SelectTrigger>
          <SelectContent>
            {workflows.map((w) => <SelectItem key={w.value} value={w.value}>{w.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export function StepParties({ data, set }: { data: WizardFormData; set: (next: Partial<WizardFormData>) => void }) {
  return (
    <div className="space-y-4 font-sans">
      <div className="space-y-1.5">
        <Label htmlFor="pname">Siz / müvekkil</Label>
        <Input id="pname" value={data.partyName} onChange={(e) => set({ partyName: e.target.value })} placeholder="Ad soyad" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pcontact">İletişim (opsiyonel)</Label>
        <Input id="pcontact" value={data.partyContact} onChange={(e) => set({ partyContact: e.target.value })} placeholder="E-posta veya telefon" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pother">Karşı taraf</Label>
        <Input id="pother" value={data.opponentName} onChange={(e) => set({ opponentName: e.target.value })} placeholder="Ad soyad veya kurum" />
      </div>
    </div>
  );
}

export function StepFacts({ data, set }: { data: WizardFormData; set: (next: Partial<WizardFormData>) => void }) {
  return (
    <div className="space-y-4 font-sans">
      <div className="space-y-1.5">
        <Label htmlFor="summary">Olayın özeti</Label>
        <Textarea id="summary" rows={6} value={data.summary} onChange={(e) => set({ summary: e.target.value })} placeholder="Kısaca ne oldu?" />
      </div>
      <p className="font-sans text-xs text-muted-foreground">
        Bu özet ajan tarafından yapılandırılmış alanlara ayrılır. İsterseniz daha sonra düzenleyebilirsiniz.
      </p>
    </div>
  );
}

export { domains };

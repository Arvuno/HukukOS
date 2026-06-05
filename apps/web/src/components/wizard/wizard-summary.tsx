import type { ReactNode } from 'react';

export function WizardSummary({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-border rounded-md border border-border bg-background">
      {items.map((it, i) => (
        <div key={i} className="grid grid-cols-2 gap-3 px-4 py-3 font-sans text-sm">
          <dt className="text-muted-foreground">{it.label}</dt>
          <dd>{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

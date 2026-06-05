import type { ReactNode } from 'react';

export interface WizardStepProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export function WizardStep({ title, description, children }: WizardStepProps) {
  return (
    <div data-testid="wizard-step">
      <h3 className="font-serif text-xl font-semibold">{title}</h3>
      {description && <p className="mt-1 font-sans text-sm text-muted-foreground">{description}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

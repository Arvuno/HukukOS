import { CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props {
  title: string;
  description?: string;
  cta?: ReactNode;
}

export function SuccessState({ title, description, cta }: Props) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="rounded-full bg-success/10 p-3 text-success">
        <CheckCircle2 className="h-8 w-8" aria-hidden />
      </div>
      <h3 className="font-serif text-lg font-medium">{title}</h3>
      {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      {cta && <div className="mt-2">{cta}</div>}
    </div>
  );
}

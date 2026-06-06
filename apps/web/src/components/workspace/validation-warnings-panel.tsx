'use client';

import { AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export type ValidationSeverity = 'info' | 'warning' | 'error';

export interface ValidationWarning {
  severity: ValidationSeverity;
  message: string;
}

interface Props {
  warnings: ValidationWarning[];
}

const severityOrder: ValidationSeverity[] = ['error', 'warning', 'info'];

const severityLabels: Record<ValidationSeverity, string> = {
  error: 'Hata',
  warning: 'Uyarı',
  info: 'Bilgi',
};

const severityStyles: Record<ValidationSeverity, { icon: string; group: string }> = {
  error: {
    icon: 'text-destructive',
    group: 'border-destructive/30 bg-destructive/5',
  },
  warning: {
    icon: 'text-amber-600',
    group: 'border-amber-300/40 bg-amber-50',
  },
  info: {
    icon: 'text-sky-600',
    group: 'border-sky-300/40 bg-sky-50',
  },
};

function SeverityIcon({ severity }: { severity: ValidationSeverity }) {
  const cls = cn('h-4 w-4 shrink-0', severityStyles[severity].icon);
  if (severity === 'error') return <AlertCircle className={cls} aria-hidden />;
  if (severity === 'warning') return <AlertTriangle className={cls} aria-hidden />;
  return <Info className={cls} aria-hidden />;
}

export function ValidationWarningsPanel({ warnings }: Props) {
  if (warnings.length === 0) {
    return (
      <p
        data-testid="validation-warnings-empty"
        className="font-sans text-sm text-success"
      >
        Doğrulama uyarısı yok.
      </p>
    );
  }

  const groups = severityOrder
    .map((s) => ({
      severity: s,
      items: warnings.filter((w) => w.severity === s),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <Card data-testid="validation-warnings-panel">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Doğrulama uyarıları</CardTitle>
        <CardDescription>
          Motorun doğrulama adımında tespit ettiği hususlar.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {groups.map((g) => (
          <div
            key={g.severity}
            data-testid={`validation-group-${g.severity}`}
            className={cn('rounded-md border p-2', severityStyles[g.severity].group)}
          >
            <p className="mb-1 font-sans text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {severityLabels[g.severity]} · {g.items.length}
            </p>
            <ul className="space-y-1 font-sans text-sm">
              {g.items.map((w, i) => (
                <li
                  key={`${g.severity}-${i}`}
                  data-testid={`validation-warning-${g.severity}-${i}`}
                  className="flex items-start gap-2"
                >
                  <SeverityIcon severity={g.severity} />
                  <span className="flex-1">{w.message}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

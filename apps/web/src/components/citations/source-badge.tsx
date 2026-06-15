import { cn } from '@/lib/utils';

export type SourceType = 'official' | 'precedent' | 'evidence' | 'template';

const styles: Record<SourceType, { bg: string; text: string; label: string }> = {
  official: { bg: 'bg-primary/10 border-primary/20', text: 'text-primary', label: 'Resmi kaynak' },
  precedent: { bg: 'bg-success/10 border-success/20', text: 'text-success', label: 'İçtihat' },
  evidence: { bg: 'bg-warning/10 border-warning/20', text: 'text-warning', label: 'Kullanıcı delili' },
  template: { bg: 'bg-muted border-border/60', text: 'text-muted-foreground', label: 'Şablon kuralı' },
};

export function SourceBadge({ type, className }: { type: SourceType; className?: string }) {
  const s = styles[type];
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-sans text-[10px] font-medium', s.bg, s.text, className)}>
      {s.label}
    </span>
  );
}

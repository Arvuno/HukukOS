'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Link2, Check } from 'lucide-react';

interface Props {
  matterId: string;
  precedentId: string;
  isAttached: boolean;
  onAttach: (note?: string) => void;
}

export function AttachToMatterButton({ isAttached, onAttach }: Props) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  if (isAttached) {
    return (
      <span data-testid="attach-attached" className="inline-flex items-center gap-1 rounded bg-green-100 px-2 py-1 text-xs text-green-900">
        <Check className="h-3 w-3" aria-hidden /> Bağlı
      </span>
    );
  }
  if (!open) {
    return (
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} aria-label="İçtihadı bağla">
        <Link2 className="mr-1 h-3 w-3" aria-hidden /> İçtihadı bağla
      </Button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Not (opsiyonel)"
        className="rounded border border-border bg-background px-2 py-1 text-xs"
        data-testid="attach-note"
      />
      <Button size="sm" onClick={() => { onAttach(note || undefined); setOpen(false); }}>Onayla</Button>
    </span>
  );
}

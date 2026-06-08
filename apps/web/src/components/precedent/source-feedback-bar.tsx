'use client';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState } from 'react';

interface Props {
  matterId: string;
  precedentId: string;
  onFeedback: (useful: boolean, note?: string) => void;
}

export function SourceFeedbackBar({ onFeedback }: Props) {
  const [note, setNote] = useState('');
  return (
    <div className="flex items-center gap-1" data-testid="source-feedback-bar">
      <Button size="sm" variant="ghost" onClick={() => onFeedback(true, note || undefined)} aria-label="Faydalı">
        <ThumbsUp className="h-3 w-3" aria-hidden />
      </Button>
      <Button size="sm" variant="ghost" onClick={() => onFeedback(false, note || undefined)} aria-label="Faydasız">
        <ThumbsDown className="h-3 w-3" aria-hidden />
      </Button>
      <input
        type="text"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="(opsiyonel not)"
        className="hidden rounded border border-border bg-background px-2 py-1 text-[10px] sm:inline-block"
        data-testid="source-feedback-note"
      />
    </div>
  );
}

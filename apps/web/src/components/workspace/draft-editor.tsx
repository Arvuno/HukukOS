'use client';

import { useEffect, useRef, useState } from 'react';
import { Textarea } from '@/components/ui/textarea';

export function DraftEditor({
  initial,
  onSave,
  readOnly,
}: {
  initial: string;
  onSave: (text: string) => void;
  readOnly?: boolean;
}) {
  const [text, setText] = useState(initial);
  const ref = useRef(text);
  ref.current = text;
  useEffect(() => {
    if (readOnly) return;
    const t = setTimeout(() => {
      if (ref.current !== initial) onSave(ref.current);
    }, 1500);
    return () => clearTimeout(t);
  }, [text, readOnly, initial, onSave]);
  return (
    <Textarea
      data-testid="draft-editor"
      value={text}
      onChange={(e) => setText(e.target.value)}
      readOnly={readOnly}
      rows={20}
      className="font-serif"
    />
  );
}

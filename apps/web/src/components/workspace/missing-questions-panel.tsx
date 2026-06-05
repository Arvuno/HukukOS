'use client';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import type { MissingQuestion } from '@/lib/agent/types';

export function MissingQuestionsPanel({
  questions,
  onAnswer,
  busy,
}: {
  questions: MissingQuestion[];
  onAnswer: (key: string, value: string) => void;
  busy?: boolean;
}) {
  const [values, setValues] = useState<Record<string, string>>({});

  if (questions.length === 0) {
    return (
      <p
        data-testid="missing-empty"
        className="text-sm text-success"
      >
        Eksik bilgi yok — sınıflandırmaya geçilebilir.
      </p>
    );
  }

  return (
    <div data-testid="missing-questions-panel" className="space-y-3">
      {questions.map((q, i) => {
        const key = q.key ?? `q_${q.ordinal ?? i}`;
        return (
          <Card key={key}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <span>{q.prompt}</span>
                {q.required && (
                  <Badge variant="destructive" className="text-[10px]">
                    Zorunlu
                  </Badge>
                )}
              </CardTitle>
              {q.rationale && <CardDescription>{q.rationale}</CardDescription>}
            </CardHeader>
            <CardContent className="space-y-2">
              <Textarea
                value={values[key] ?? ''}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [key]: e.target.value }))
                }
                rows={3}
                disabled={busy}
                placeholder="Cevabınızı yazın..."
              />
              <Button
                size="sm"
                onClick={() => onAnswer(key, values[key] ?? '')}
                disabled={busy || !values[key]}
              >
                Cevabı kaydet
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

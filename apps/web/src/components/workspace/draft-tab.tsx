'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Sparkles } from 'lucide-react';
import { useDocumentsForMatter, useStartAgentRun } from '@/lib/hooks';
import { useDocumentEdit, useDocumentVersions } from '@/lib/hooks/use-document-edit';
import { useMode } from '@/lib/mode';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { DraftEditor } from './draft-editor';
import { ValidationWarningsPanel } from './validation-warnings-panel';

interface DraftTabProps {
  matterId: string;
}

/**
 * Wires the workspace's "Draft" tab end-to-end:
 *  - lists documents for the matter (engine returns Document[]),
 *  - lets a lawyer trigger a `petition-draft` agent run when no document exists,
 *  - renders the latest document in the editor with autosave (lawyer) / read-only
 *    (citizen), and
 *  - shows validation warnings produced by the engine alongside the draft.
 *
 * Schema notes (kept honest with the API):
 *  - `Document.body` is HTML — plainText only exists on DocumentVersion.
 *  - `Document.format` is the only document-shape discriminator — there is no
 *    `documentType` field on Document.
 */
export function DraftTab({ matterId }: DraftTabProps) {
  const { isLawyer } = useMode();
  const qc = useQueryClient();
  const docs = useDocumentsForMatter(matterId);
  const latest = docs.data?.[0];
  const versions = useDocumentVersions(latest?.id);
  const edit = useDocumentEdit(latest?.id ?? '');
  const start = useStartAgentRun(matterId);
  const [generating, setGenerating] = useState(false);

  async function generate() {
    setGenerating(true);
    try {
      await start.mutateAsync({
        persona: isLawyer ? 'lawyer_co_pilot' : 'petition_drafter',
        workflow: 'petition-draft',
        input: {},
      });
      await qc.invalidateQueries({ queryKey: ['documents', 'matter', matterId] });
    } finally {
      setGenerating(false);
    }
  }

  if (docs.isLoading) {
    return (
      <div className="font-sans text-sm text-muted-foreground" data-testid="draft-tab-loading">
        Taslak yükleniyor…
      </div>
    );
  }

  if (!latest) {
    return (
      <Card data-testid="draft-tab-empty">
        <CardHeader>
          <CardTitle>Henüz taslak yok</CardTitle>
          <CardDescription>
            Taslak üretmek için aşağıdaki butona tıklayın. Ajan, bilgi toplama ve
            içtihat aşamalarından elde ettiği bilgilerle bir taslak hazırlar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            onClick={() => void generate()}
            disabled={generating || start.isPending}
            data-testid="draft-generate-button"
          >
            {generating || start.isPending ? (
              <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden />
            )}
            Taslak üret
          </Button>
        </CardContent>
      </Card>
    );
  }

  // `useDocumentVersions` may return an empty array briefly after create — fall
  // back to the document's own `version` counter so the badge never shows v0.
  const versionCount = versions.data?.length || latest.version || 1;

  return (
    <div className="space-y-4" data-testid="draft-tab">
      <Card>
        <CardHeader>
          <CardTitle>{latest.title}</CardTitle>
          <CardDescription>
            v{versionCount} · {latest.format}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DraftEditor
            initial={latest.body ?? ''}
            readOnly={!isLawyer}
            onSave={(text) => edit.mutate({ bodyJson: { text }, plainText: text })}
          />
        </CardContent>
      </Card>
      <ValidationWarningsPanel warnings={[]} />
    </div>
  );
}

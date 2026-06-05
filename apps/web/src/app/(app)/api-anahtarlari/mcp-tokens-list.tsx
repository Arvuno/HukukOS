'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { KeyRound, Plus, Trash2 } from 'lucide-react';
import { mcpTokens } from '@/lib/api';
import type { McpTokenCreateT } from '@/lib/api/schemas/mcp-token';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';

const SCOPES = [
  { value: 'matters:read', label: 'İşler (okuma)' },
  { value: 'documents:read', label: 'Belgeler (okuma)' },
  { value: 'agent-runs:read', label: 'Ajan çalışmaları (okuma)' },
  { value: 'matters:write', label: 'İşler (yazma)' },
] as const;

export function McpTokensList() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['mcp-tokens'], queryFn: ({ signal }) => mcpTokens.list(signal) });
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [scopes, setScopes] = useState<string[]>(['matters:read']);
  const [created, setCreated] = useState<{ secret: string; label: string } | null>(null);

  const create = useMutation({
    mutationFn: (body: McpTokenCreateT) => mcpTokens.create(body),
    onSuccess: (t) => {
      qc.invalidateQueries({ queryKey: ['mcp-tokens'] });
      setCreated({ secret: t.secret, label: t.label });
      setOpen(false);
      setLabel('');
    },
  });
  const revoke = useMutation({
    mutationFn: (id: string) => mcpTokens.revoke(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['mcp-tokens'] });
      toast.success('Token iptal edildi');
    },
  });

  if (q.isLoading) return <LoadingSkeleton shape="list" />;
  if (q.isError) return <ErrorState code="FETCH_FAILED" message="Token'lar yüklenemedi." />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="font-sans text-sm text-muted-foreground">{q.data?.length ?? 0} aktif token</p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="mr-1 h-4 w-4" aria-hidden /> Yeni token
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Yeni MCP token</DialogTitle>
              <DialogDescription>
                Bir etiket ve kapsam seçin. Token bir kez gösterilecek.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 font-sans">
              <div className="space-y-1.5">
                <Label htmlFor="lbl">Etiket</Label>
                <Input
                  id="lbl"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="örn. Claude Code"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Kapsamlar</Label>
                <div className="space-y-1">
                  {SCOPES.map((s) => (
                    <label key={s.value} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={scopes.includes(s.value)}
                        onChange={(e) =>
                          setScopes(
                            e.target.checked
                              ? [...scopes, s.value]
                              : scopes.filter((x) => x !== s.value),
                          )
                        }
                      />
                      {s.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                İptal
              </Button>
              <Button
                onClick={() => create.mutate({ label, scopes })}
                disabled={!label || scopes.length === 0 || create.isPending}
              >
                Oluştur
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {created && (
        <Card className="border-success/40 bg-success/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-success">
              <KeyRound className="h-4 w-4" aria-hidden /> Token oluşturuldu
            </CardTitle>
            <CardDescription>
              Bu değeri güvenli bir yere kaydedin — bir daha gösterilmeyecek.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <code className="block break-all rounded bg-background p-2 font-mono text-xs">
              {created.secret}
            </code>
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => setCreated(null)}>
              Kapattım, kapat
            </Button>
          </CardContent>
        </Card>
      )}

      {!q.data || q.data.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="h-8 w-8" />}
          title="Token yok"
          description="Yeni bir token oluşturarak başlayın."
        />
      ) : (
        <div className="space-y-2">
          {q.data.map((t) => (
            <Card key={t.id}>
              <CardContent className="flex items-center gap-3 p-4">
                <KeyRound className="h-4 w-4 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-serif text-sm font-medium">{t.label}</p>
                  <p className="font-mono text-xs text-muted-foreground">{t.prefix}…</p>
                </div>
                <div className="hidden gap-1 md:flex">
                  {t.scopes.map((s) => (
                    <Badge key={s} variant="outline" className="font-mono text-[10px]">
                      {s}
                    </Badge>
                  ))}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="İptal"
                  onClick={() => revoke.mutate(t.id)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" aria-hidden />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

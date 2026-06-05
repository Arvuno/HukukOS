'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { settings as api } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { LoadingSkeleton, ErrorState } from '@/components/states';

export function SettingsForm() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['settings'], queryFn: ({ signal }) => api.get(signal) });
  const m = useMutation({
    mutationFn: api.patch,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      toast.success('Ayarlar kaydedildi');
    },
  });

  if (q.isLoading) return <LoadingSkeleton shape="detail" />;
  if (q.isError || !q.data) return <ErrorState code="FETCH_FAILED" message="Ayarlar yüklenemedi." />;

  const s = q.data;
  return (
    <div className="max-w-2xl space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profil</CardTitle>
          <CardDescription>Görünür adınız ve e-posta adresiniz.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="displayName">Görünür ad</Label>
            <Input
              id="displayName"
              defaultValue={s.displayName}
              onBlur={(e) => m.mutate({ displayName: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">E-posta</Label>
            <Input
              id="email"
              type="email"
              defaultValue={s.email}
              onBlur={(e) => m.mutate({ email: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Bildirimler</CardTitle>
          <CardDescription>Belirli olaylarda bildirim al.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {(['agentStepComplete', 'citationAdded', 'exportReady'] as const).map((k) => (
            <div key={k} className="flex items-center justify-between">
              <Label className="font-sans">{labelFor(k)}</Label>
              <Switch
                checked={s.notifications[k]}
                onCheckedChange={(v) =>
                  m.mutate({ notifications: { ...s.notifications, [k]: v } })
                }
              />
            </div>
          ))}
        </CardContent>
      </Card>
      <Button onClick={() => qc.invalidateQueries({ queryKey: ['settings'] })} variant="secondary">
        Yenile
      </Button>
    </div>
  );
}

function labelFor(k: 'agentStepComplete' | 'citationAdded' | 'exportReady') {
  return k === 'agentStepComplete'
    ? 'Ajan adımı tamamlandığında'
    : k === 'citationAdded'
      ? 'Yeni alıntı eklendiğinde'
      : 'Dışa aktarım hazır olduğunda';
}

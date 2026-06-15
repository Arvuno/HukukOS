'use client';

import { useState } from 'react';
import { ChevronUp, History, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { TimelineStepList } from '@/components/timeline';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAgentRunsForMatter } from '@/lib/hooks';

export function TimelineDrawer({ matterId }: { matterId: string }) {
  const [open, setOpen] = useState(true);
  const runs = useAgentRunsForMatter(matterId);
  const activeRun = runs.data?.find((r) => r.status === 'running' || r.status === 'succeeded');
  const steps = activeRun?.steps ?? [];
  const isRunning = activeRun?.status === 'running';
  const completedSteps = steps.filter((s) => s.status === 'succeeded').length;

  return (
    <div className="border-t border-border bg-card" data-testid="timeline-drawer">
      <div className="flex h-12 items-center gap-3 px-4 md:px-6">
        <div className="flex items-center gap-2">
          {isRunning ? (
            <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />
          ) : (
            <History className="h-4 w-4 text-muted-foreground" aria-hidden />
          )}
          <span className="font-sans text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Ajan zaman çizelgesi
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-mono text-[10px]">
            {completedSteps}/{steps.length} adım
          </Badge>
          {isRunning && (
            <Badge variant="outline" className="border-primary/30 text-primary text-[10px]">
              Çalışıyor
            </Badge>
          )}
        </div>
        <Button variant="ghost" size="sm" className="ml-auto h-8" onClick={() => setOpen((o) => !o)}>
          {open ? 'Gizle' : 'Göster'}
          <motion.span animate={{ rotate: open ? 0 : 180 }} transition={{ duration: 0.18 }} className="ml-1">
            <ChevronUp className="h-3.5 w-3.5" aria-hidden />
          </motion.span>
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 md:px-6">
              {steps.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="rounded-full bg-muted p-3 text-muted-foreground">
                    <History className="h-5 w-5" aria-hidden />
                  </div>
                  <p className="mt-3 font-sans text-sm text-muted-foreground">
                    Henüz bir ajan çalışması yok.
                  </p>
                  <p className="mt-1 font-sans text-xs text-muted-foreground">
                    Bilgi toplama başlatıldığında adımlar burada görünecek.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  <TimelineStepList steps={steps} />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

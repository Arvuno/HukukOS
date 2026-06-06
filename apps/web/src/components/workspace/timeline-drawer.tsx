'use client';

import { useState } from 'react';
import { ChevronUp, History } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { TimelineStepList } from '@/components/timeline';
import { Button } from '@/components/ui/button';
import { useAgentRunsForMatter } from '@/lib/hooks';

export function TimelineDrawer({ matterId }: { matterId: string }) {
  const [open, setOpen] = useState(true);
  const runs = useAgentRunsForMatter(matterId);
  const activeRun = runs.data?.find((r) => r.status === 'running' || r.status === 'succeeded');
  const steps = activeRun?.steps ?? [];

  return (
    <div className="border-t border-border bg-card" data-testid="timeline-drawer">
      <div className="flex h-11 items-center gap-2 px-4">
        <History className="h-4 w-4 text-muted-foreground" aria-hidden />
        <span className="font-sans text-xs uppercase tracking-wider text-muted-foreground">Ajan zaman çizelgesi</span>
        <span className="font-sans text-xs text-muted-foreground">· {steps.length} adım</span>
        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setOpen((o) => !o)}>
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
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">
              {steps.length === 0 ? (
                <p className="font-sans text-xs text-muted-foreground">Henüz bir ajan çalışması yok.</p>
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

'use client';

import { Scale, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useMode } from '@/lib/mode';
import { strings } from '@/lib/i18n/strings';

export function ModeToggle() {
  const { mode, toggle, isLawyer } = useMode();
  const current = strings[mode];
  const next = isLawyer ? current.modeToggleCitizen : current.modeToggleLawyer;
  const tooltip = isLawyer ? current.modeToggleSwitchToCitizen : current.modeToggleSwitchToLawyer;

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={toggle}
            aria-label={`${current.modeToggleHint} → ${next}`}
            className="gap-2"
            data-testid="mode-toggle"
            data-mode={mode}
          >
            {isLawyer ? <Scale className="h-4 w-4" aria-hidden /> : <User className="h-4 w-4" aria-hidden />}
            <span className="text-xs font-sans font-medium">
              {isLawyer ? current.modeToggleLawyer : current.modeToggleCitizen}
            </span>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">{tooltip}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

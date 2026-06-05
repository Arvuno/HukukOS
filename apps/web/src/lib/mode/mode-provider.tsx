'use client';

import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Mode } from '@/lib/i18n/types';

const STORAGE_KEY = 'hukukos.mode';

export interface ModeContextValue {
  mode: Mode;
  setMode: (mode: Mode) => void;
  toggle: () => void;
  isCitizen: boolean;
  isLawyer: boolean;
}

export const ModeContext = createContext<ModeContextValue | null>(null);

function readInitialMode(): Mode {
  if (typeof window === 'undefined') return 'citizen';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === 'lawyer' || stored === 'citizen') return stored;
  return 'citizen';
}

function densityFor(mode: Mode): 'comfortable' | 'compact' {
  return mode === 'citizen' ? 'comfortable' : 'compact';
}

export function ModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>('citizen');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const initial = readInitialMode();
    setModeState(initial);
    setHydrated(true);
  }, []);

  const setMode = useCallback((next: Mode) => {
    setModeState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.dataset['mode'] = next;
      document.documentElement.dataset['density'] = densityFor(next);
    }
  }, []);

  const toggle = useCallback(() => {
    setMode(mode === 'citizen' ? 'lawyer' : 'citizen');
  }, [mode, setMode]);

  useEffect(() => {
    // We write the dataset both in setMode (synchronous, avoids a one-frame
    // flash with stale density) and in this effect (covers initial hydration
    // from localStorage and any non-setMode mode changes). The double-write
    // is cheap and idempotent.
    if (hydrated && typeof document !== 'undefined') {
      document.documentElement.dataset['mode'] = mode;
      document.documentElement.dataset['density'] = densityFor(mode);
    }
  }, [mode, hydrated]);

  const value = useMemo<ModeContextValue>(
    () => ({ mode, setMode, toggle, isCitizen: mode === 'citizen', isLawyer: mode === 'lawyer' }),
    [mode, setMode, toggle],
  );

  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>;
}

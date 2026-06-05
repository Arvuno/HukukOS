'use client';

import { useContext } from 'react';
import { ModeContext } from './mode-provider';

export function useMode() {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error('useMode must be used inside <ModeProvider>');
  return ctx;
}

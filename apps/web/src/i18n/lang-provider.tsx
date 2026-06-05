'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import tr from '../../messages/tr.json';
import en from '../../messages/en.json';

export type Locale = 'tr' | 'en';
const DEFAULT: Locale = 'tr';
const STORAGE_KEY = 'hukukos.locale';

const MESSAGES: Record<Locale, Record<string, unknown>> = { tr, en };

interface Ctx {
  locale: Locale;
  setLocale: (l: Locale) => void;
}

const LangContext = createContext<Ctx | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  // SSR-safe default; real value loaded on the client.
  const [locale, setLocaleState] = useState<Locale>(DEFAULT);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'tr' || stored === 'en') setLocaleState(stored);
    } catch {
      // ignore — privacy mode, SSR, etc.
    }
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      // ignore
    }
    // Reflect on <html lang> for assistive tech + browser tooling.
    if (typeof document !== 'undefined') document.documentElement.lang = l;
  }, []);

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);

  return (
    <LangContext.Provider value={value}>
      <NextIntlClientProvider
        locale={locale}
        messages={MESSAGES[locale] as never}
        // Re-render messages when locale changes.
        key={locale}
      >
        {children}
      </NextIntlClientProvider>
    </LangContext.Provider>
  );
}

export function useLocale(): Ctx {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLocale must be used inside <LangProvider>');
  return ctx;
}

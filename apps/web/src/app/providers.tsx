'use client';

import { ThemeProvider } from 'next-themes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { ModeProvider } from '@/lib/mode';
import { MSWProvider } from '@/mocks/provider';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 },
          mutations: { retry: 0 },
        },
      }),
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <QueryClientProvider client={queryClient}>
        <ModeProvider>
          <MSWProvider>
            {children}
            <Toaster richColors position="top-right" />
          </MSWProvider>
        </ModeProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

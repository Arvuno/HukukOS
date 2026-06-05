'use client';

import { useTranslations } from 'next-intl';
import { Languages } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useLocale, type Locale } from '@/i18n/lang-provider';

const LOCALES: { value: Locale; labelKey: 'tr' | 'en' }[] = [
  { value: 'tr', labelKey: 'tr' },
  { value: 'en', labelKey: 'en' },
];

export function LangSwitch() {
  const t = useTranslations('Common');
  const { locale, setLocale } = useLocale();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t('language')}>
          <Languages className="h-4 w-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuLabel>{t('language')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {LOCALES.map((l) => (
          <DropdownMenuItem
            key={l.value}
            onSelect={() => setLocale(l.value)}
            data-active={locale === l.value}
            aria-current={locale === l.value ? 'true' : undefined}
          >
            <span className="flex-1">{t(l.labelKey)}</span>
            {locale === l.value && <span aria-hidden>✓</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

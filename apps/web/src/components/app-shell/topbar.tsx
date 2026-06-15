'use client';

import { ModeToggle } from './mode-toggle';
import { ThemeToggle } from './theme-toggle';
import { UserMenu } from './user-menu';
import { SearchTrigger } from './search-trigger';
import { Breadcrumb } from './breadcrumb';
import { MobileNav } from './mobile-nav';
import { LangSwitch } from './lang-switch';
import { useBreadcrumbs } from './use-breadcrumbs';

export function Topbar() {
  const crumbs = useBreadcrumbs();
  return (
    <header className="sticky top-0 z-30 flex min-h-16 items-center gap-3 border-b border-border/70 bg-background/85 px-4 backdrop-blur md:px-6">
      <MobileNav />
      <Breadcrumb items={crumbs} />
      <div className="ml-auto flex items-center gap-2">
        <SearchTrigger />
        <ModeToggle />
        <LangSwitch />
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}

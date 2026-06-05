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
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur">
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

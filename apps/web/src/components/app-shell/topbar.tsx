'use client';

import { ModeToggle } from './mode-toggle';
import { ThemeToggle } from './theme-toggle';
import { UserMenu } from './user-menu';
import { SearchTrigger } from './search-trigger';
import type { Crumb } from './breadcrumb';
import { Breadcrumb } from './breadcrumb';

export function Topbar({ crumbs }: { crumbs?: Crumb[] }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur">
      {crumbs && <Breadcrumb items={crumbs} />}
      <div className="ml-auto flex items-center gap-2">
        <SearchTrigger />
        <ModeToggle />
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}

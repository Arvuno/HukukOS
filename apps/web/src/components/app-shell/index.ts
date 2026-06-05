// Plan divergence (Task 17, lines 3574-3584): the original spec exports
// Topbar, UserMenu, SearchTrigger, and Breadcrumb from this barrel, but
// those components don't exist yet — they land in later tasks (Task 18+).
// Exporting non-existent names would fail `tsc` immediately.
//
// Decision: export only the components that exist today. Future tasks add
// their exports here as they land. See docs/superpowers/plans/2026-06-05-hukukos-web-foundation.md
// for the original (aspirational) barrel.
export { Sidebar } from './sidebar';
export { ModeToggle } from './mode-toggle';
export { ThemeToggle } from './theme-toggle';

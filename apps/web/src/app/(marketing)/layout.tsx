import { MarketingHeader } from './marketing-header';
import { MarketingFooter } from './marketing-footer';

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />
      {/* No `id="main"` here — the root `app/layout.tsx` already provides the
          skip-link target. Adding a second one would produce duplicate IDs. */}
      <main className="flex-1">{children}</main>
      <MarketingFooter />
    </div>
  );
}

import { MarketingHeader } from './marketing-header';
import { MarketingFooter } from './marketing-footer';

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />
      {/* Plain <div>, not <main>: the root `app/layout.tsx` already owns the
          <main id="main" tabIndex={-1}> landmark (skip-link target). A nested
          <main> would be invalid HTML and break the ARIA "main" model. The
          flex-1 class still pushes the footer to the bottom of the viewport. */}
      <div className="flex-1">{children}</div>
      <MarketingFooter />
    </div>
  );
}

import type { Metadata } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const serif = Newsreader({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = IBM_Plex_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap', weight: ['400', '500', '600', '700'] });
const mono = IBM_Plex_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap', weight: ['400', '500', '600'] });

export const metadata: Metadata = {
  title: { default: 'HukukOS', template: '%s · HukukOS' },
  description: 'Türk hukuku için kaynak temelli taslak altyapısı.',
  applicationName: 'HukukOS',
  icons: { icon: '/favicon.svg' },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" suppressHydrationWarning className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <a href="#main" className="skip-link">İçeriğe atla</a>
        <main id="main" tabIndex={-1} className="min-h-dvh outline-none">
          <Providers>{children}</Providers>
        </main>
      </body>
    </html>
  );
}

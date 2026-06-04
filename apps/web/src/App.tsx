import { Link, Route, Routes } from 'react-router-dom';
import { LandingPage } from './pages/Landing.js';
import { DashboardPage } from './pages/Dashboard.js';
import { DraftPage } from './pages/Draft.js';
import { TemplatesPage } from './pages/Templates.js';

export function App() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-neutral-200 bg-white/60 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/60">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="font-semibold tracking-tight">
            HukukOS
          </Link>
          <nav className="flex items-center gap-6 text-sm">
            <Link to="/dashboard" className="text-neutral-700 hover:text-current dark:text-neutral-300">
              Pano
            </Link>
            <Link to="/draft" className="text-neutral-700 hover:text-current dark:text-neutral-300">
              Taslak Sorgu
            </Link>
            <Link to="/templates" className="text-neutral-700 hover:text-current dark:text-neutral-300">
              Şablonlar
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/draft" element={<DraftPage />} />
          <Route path="/templates" element={<TemplatesPage />} />
        </Routes>
      </main>

      <footer className="border-t border-neutral-200 py-6 text-center text-xs text-neutral-500 dark:border-neutral-800">
        HukukOS — Taslak üretir, hukuki tavsiye değildir.
      </footer>
    </div>
  );
}

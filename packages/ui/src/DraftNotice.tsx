import type { ReactNode } from 'react';

/**
 * DraftNotice
 *
 * Renders a clearly-visible notice that the content is a draft and not legal
 * advice. Use this on every page or panel that surfaces AI-generated output.
 */
export function DraftNotice({ children }: { children?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
      <span aria-hidden="true" className="mt-0.5 text-lg">⚠</span>
      <div className="text-sm">
        <strong className="block font-semibold">Bu bir taslaktır, hukuki tavsiye değildir.</strong>
        <p className="mt-1">
          {children ??
            'HukukOS tarafından üretilen bu içerik yalnızca taslak niteliğindedir. Kullanmadan önce bir avukat tarafından incelenmelidir.'}
        </p>
      </div>
    </div>
  );
}

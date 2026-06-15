'use client';
/**
 * OrgSwitcher — minimal dropdown that lists the user's memberships
 * and calls `switchOrg(id)`. Read-only in this PR; the full settings
 * page lives in a follow-up.
 */
import { useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

export function OrgSwitcher() {
  const { session, switchOrg } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!session) return null;
  if (session.memberships.length === 0) {
    return (
      <div className="text-sm text-muted-foreground px-2" data-testid="org-switcher-empty">
        Kişisel kullanım
      </div>
    );
  }
  const activeId = session.activeOrgId ?? '';
  return (
    <select
      className="rounded-md border bg-background px-2 py-1 text-sm"
      value={activeId}
      disabled={busy}
      onChange={async (e) => {
        setBusy(true);
        try {
          await switchOrg(e.target.value || null);
        } finally {
          setBusy(false);
        }
      }}
      aria-label="Aktif organizasyon"
      data-testid="org-switcher"
    >
      <option value="" disabled>
        Organizasyon seç…
      </option>
      {session.memberships.map((m) => (
        <option key={m.orgId} value={m.orgId}>
          {m.name} ({m.role})
        </option>
      ))}
    </select>
  );
}

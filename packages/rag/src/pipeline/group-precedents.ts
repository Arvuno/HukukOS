export interface GroupablePrecedent {
  id: string;
  chamber?: string;
  topic: string;
}

export interface GroupedPrecedents {
  byChamber: Record<string, string[]>;
  byTopic: Record<string, string[]>;
}

const UNKNOWN = 'Bilinmiyor';

/**
 * Pure, deterministic grouping of precedents by chamber and topic.
 * Preserves the input order within each group.
 * Missing chambers are bucketed under the "Bilinmiyor" key (Turkish for "unknown")
 * — never silently dropped, never silently defaulted to a real chamber name.
 */
export function groupPrecedents(rows: GroupablePrecedent[]): GroupedPrecedents {
  const byChamber: Record<string, string[]> = {};
  const byTopic: Record<string, string[]> = {};
  for (const r of rows) {
    const c = r.chamber && r.chamber.trim().length > 0 ? r.chamber : UNKNOWN;
    const t = r.topic && r.topic.trim().length > 0 ? r.topic : UNKNOWN;
    (byChamber[c] ??= []).push(r.id);
    (byTopic[t] ??= []).push(r.id);
  }
  return { byChamber, byTopic };
}

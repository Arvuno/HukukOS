import type { LegalMatterT, MatterT, PartyT, FactT } from '@/lib/api/schemas/matter';

/** Project the wire LegalMatter into the UI's flat Matter view. */
export function deriveMatterUi(m: LegalMatterT): MatterT {
  const dsl = m.structuredDslJson as {
    parties?: PartyT[];
    facts?: FactT[];
    summary?: string;
  };
  return {
    id: m.id,
    title: m.title,
    status: (m.status as MatterT['status']) ?? 'draft',
    workflowType: m.workflowType ?? 'unspecified',
    domain: m.domain ?? 'unspecified',
    jurisdiction: 'TR',
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
    parties: dsl.parties ?? [],
    facts: dsl.facts ?? [],
    summary: dsl.summary,
  };
}

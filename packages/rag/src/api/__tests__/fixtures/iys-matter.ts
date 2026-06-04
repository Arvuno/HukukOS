import type { LegalMatter } from '@hukukos/legal-dsl';

export function buildIysSpamCallsMatter(): LegalMatter {
  return {
    id: 'mtr_iys_1',
    schemaVersion: '1.0',
    jurisdiction: 'TR',
    createdAt: '2026-06-04T00:00:00.000Z',
    updatedAt: '2026-06-04T00:00:00.000Z',
    primaryDomain: 'commercial_electronic_communication',
    secondaryDomains: [],
    workflow: { type: 'btk_iys_complaint', state: 'intake', history: [] },
    intake: {
      rawInput: 'Bankam sürekli arıyor, IYS iznim yok. Şikâyet etmek istiyorum.',
      workingTitle: 'IYS izinsiz banka aramaları',
      summary: 'IYS izni olmadan yapılan ticari elektronik aramalar',
    },
    parties: [],
    facts: [],
    evidence: [],
    claims: [],
    issues: [],
    routing: [],
    legalSources: [],
    precedents: [],
    petitionSections: [],
    riskFlags: [],
    missingQuestions: [],
    outputs: [],
    tags: [],
    metadata: {},
  } as unknown as LegalMatter;
}

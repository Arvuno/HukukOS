import { describe, expect, it } from 'vitest';
import {
  createEmptyLegalMatter,
  createMatterContext,
  normalizeCitizenInput,
  addFact,
  addEvidence,
  addClaim,
  addLegalIssue,
  addRouting,
  addLegalSourceReference,
  addPrecedentReference,
  addPetitionSection,
  addRiskFlag,
  addMissingQuestion,
  addOutputDocument,
  addParty,
  transitionWorkflow,
  serializeMatter,
  deserializeMatter,
  sequentialIdFactory,
  CURRENT_DSL_SCHEMA_VERSION,
  TR_DOMAIN_KEYWORDS,
  isKnownLegalDomain,
  isTerminalWorkflowState,
  KNOWN_LEGAL_DOMAINS,
  KNOWN_LEGAL_WORKFLOW_TYPES,
  KNOWN_AUTHORITY_TYPES,
  KNOWN_EVIDENCE_TYPES,
} from './index.js';
import type { Clock } from './utils.js';

const FIXED_NOW = '2026-06-01T12:00:00.000Z';
const fixedClock: Clock = { now: () => new Date(FIXED_NOW) };

function makeCtx() {
  return createMatterContext({ ids: sequentialIdFactory(), clock: fixedClock });
}

describe('normalizeCitizenInput', () => {
  it('trims, collapses whitespace, and produces a UserStory', () => {
    const ctx = makeCtx();
    const result = normalizeCitizenInput(
      '   Bankamdan İYS opt-out yaptım   ama  ısrarlı pazarlama arıyorlar.   ',
      ctx,
    );
    expect(result.story.rawInput).toBe('Bankamdan İYS opt-out yaptım ama ısrarlı pazarlama arıyorlar.');
    expect(result.story.submittedAt).toBe(FIXED_NOW);
    expect(result.story.language).toBe('tr');
    expect(result.story.channel).toBe('web');
    expect(result.guessedDomain).toBe('commercial_electronic_communication');
    expect(result.domainHints).toContain('commercial_electronic_communication');
  });

  it('falls back to general_petition when no keywords match', () => {
    const ctx = makeCtx();
    const result = normalizeCitizenInput('Lorem ipsum dolor sit amet.', ctx);
    expect(result.guessedDomain).toBe('general_petition');
    expect(result.domainHints.length).toBe(0);
  });

  it('throws on empty input', () => {
    const ctx = makeCtx();
    expect(() => normalizeCitizenInput('   \n  ', ctx)).toThrow(/empty/i);
  });

  it('respects skipDomainGuess', () => {
    const ctx = makeCtx();
    const result = normalizeCitizenInput('kvkk veri ihlali', ctx, { skipDomainGuess: true });
    expect(result.domainHints).toHaveLength(0);
    expect(result.guessedDomain).toBe('general_petition');
  });

  it('overrides language and channel', () => {
    const ctx = makeCtx();
    const result = normalizeCitizenInput('Some English text', ctx, {
      language: 'en',
      channel: 'mcp',
      submitterKind: 'lawyer',
    });
    expect(result.story.language).toBe('en');
    expect(result.story.channel).toBe('mcp');
    expect(result.story.submitterKind).toBe('lawyer');
  });
});

describe('createEmptyLegalMatter', () => {
  it('produces a schema-valid empty matter with deterministic ids', () => {
    const ctx = makeCtx();
    const { story } = normalizeCitizenInput('Test matter.', ctx);
    const matter = createEmptyLegalMatter(ctx, {
      story,
      primaryDomain: 'consumer_law',
      workflowType: 'consumer_arbitration_application',
    });
    expect(matter.id).toBe('mtr_0001');
    expect(matter.schemaVersion).toBe(CURRENT_DSL_SCHEMA_VERSION);
    expect(matter.jurisdiction).toBe('TR');
    expect(matter.primaryDomain).toBe('consumer_law');
    expect(matter.workflow.type).toBe('consumer_arbitration_application');
    expect(matter.workflow.state).toBe('draft_intake');
    expect(matter.facts).toEqual([]);
    expect(matter.createdAt).toBe(FIXED_NOW);
    expect(matter.updatedAt).toBe(FIXED_NOW);
  });

  it('defaults to general_petition and unspecified workflow', () => {
    const ctx = makeCtx();
    const { story } = normalizeCitizenInput('Plain text.', ctx);
    const matter = createEmptyLegalMatter(ctx, { story });
    expect(matter.primaryDomain).toBe('general_petition');
    expect(matter.workflow.type).toBe('unspecified');
  });

  it('throws on an unknown legal domain (defence-in-depth)', () => {
    const ctx = makeCtx();
    const { story } = normalizeCitizenInput('x', ctx);
    expect(() =>
      createEmptyLegalMatter(ctx, {
        story,
        // @ts-expect-error — intentionally invalid for defence-in-depth check.
        primaryDomain: 'not_a_domain',
      }),
    ).toThrow();
  });
});

describe('add helpers', () => {
  function bootstrap() {
    const ctx = makeCtx();
    const { story } = normalizeCitizenInput('A matter to grow.', ctx);
    const matter = createEmptyLegalMatter(ctx, { story, primaryDomain: 'consumer_law' });
    return { ctx, matter };
  }

  it('addFact appends a Fact and bumps updatedAt', () => {
    const { ctx, matter } = bootstrap();
    const next = addFact(matter, ctx, {
      kind: 'event',
      summary: 'A thing happened',
      narrative: 'A longer narrative.',
      asserted: true,
      disputed: false,
      involvedPartyIds: [],
      supportingEvidenceIds: [],
      tags: [],
      metadata: {},
    });
    expect(next.facts).toHaveLength(1);
    expect(next.facts[0]?.id).toMatch(/^fct_/);
    expect(matter.facts).toHaveLength(0); // original untouched (pure)
  });

  it('addEvidence + addParty + addClaim + addLegalIssue + addRouting compose', () => {
    const { ctx, matter: m0 } = bootstrap();
    const m1 = addParty(m0, ctx, {
      role: 'respondent',
      kind: 'legal_entity',
      displayName: 'Acme A.Ş.',
      isSelf: false,
      identifiers: [],
      metadata: {},
    });
    const m2 = addEvidence(m1, ctx, {
      type: 'invoice',
      label: 'Invoice 2026-04-01',
      storage: { kind: 'placeholder', placeholder: true },
      supportsFactIds: [],
      tags: [],
      metadata: {},
      releaseConsent: false,
    });
    const m3 = addClaim(m2, ctx, {
      kind: 'restitution',
      title: 'Refund',
      description: 'Please refund the amount.',
      supportingFactIds: [],
      supportingLegalSourceIds: [],
      supportingPrecedentIds: [],
      metadata: {},
    });
    const m4 = addLegalIssue(m3, ctx, {
      domain: 'consumer_law',
      code: 'defective_product',
      title: 'Defective product',
      triggeringFactIds: [],
      reviewed: false,
      metadata: {},
    });
    const m5 = addRouting(m4, ctx, {
      authority: 'CONSUMER_ARBITRATION_COMMITTEE',
      jurisdiction: 'TR',
      channel: 'online_portal',
      rationale: 'Within monetary limit.',
      confidence: 0.9,
      isPrimary: true,
    });
    expect(m5.parties).toHaveLength(1);
    expect(m5.evidence).toHaveLength(1);
    expect(m5.claims).toHaveLength(1);
    expect(m5.issues).toHaveLength(1);
    expect(m5.routing).toHaveLength(1);
  });

  it('addLegalSourceReference + addPrecedentReference + addPetitionSection compose', () => {
    const { ctx, matter: m0 } = bootstrap();
    const m1 = addLegalSourceReference(m0, ctx, {
      ref: { source: 'mevzuat', number: '6502', kind: 'kanun' },
      label: 'TKHK',
      passageQuote: 'Some statute text.',
      usage: 'supporting',
      metadata: {},
    });
    const m2 = addPrecedentReference(m1, ctx, {
      decision: { court: 'yargitay', number: '2020/1', date: '2021-01-01', title: 'A title' },
      label: 'Yarg. 1/1',
      usage: 'persuasive',
      metadata: {},
    });
    const m3 = addPetitionSection(m2, ctx, {
      type: 'facts',
      title: 'OLAYLAR',
      body: 'Some facts text.',
      ordinal: 0,
      refersToFactIds: [],
      refersToClaimIds: [],
      refersToLegalSourceIds: [],
      refersToPrecedentIds: [],
      refersToEvidenceIds: [],
      required: true,
      metadata: {},
    });
    expect(m3.legalSources).toHaveLength(1);
    expect(m3.precedents).toHaveLength(1);
    expect(m3.petitionSections).toHaveLength(1);
  });

  it('addRiskFlag + addMissingQuestion + addOutputDocument compose', () => {
    const { ctx, matter: m0 } = bootstrap();
    const m1 = addRiskFlag(m0, ctx, {
      level: 'medium',
      category: 'insufficient_evidence',
      title: 'Need more proof',
      description: 'Witness statement missing.',
      acknowledged: false,
      metadata: {},
    });
    const m2 = addMissingQuestion(m1, ctx, {
      kind: 'short_text',
      prompt: 'Karşı tarafın adresini biliyor musunuz?',
      required: true,
      materialiseAs: 'party',
      resolved: false,
      metadata: {},
    });
    const m3 = addOutputDocument(m2, ctx, {
      workflowType: 'cease_and_desist_notice',
      format: 'docx',
      language: 'tr',
      title: 'İhtarname',
      status: 'pending',
      isDraft: true,
      composedFromSectionIds: [],
      metadata: {},
    });
    expect(m3.riskFlags).toHaveLength(1);
    expect(m3.missingQuestions).toHaveLength(1);
    expect(m3.outputs).toHaveLength(1);
    expect(m3.outputs[0]?.isDraft).toBe(true);
  });
});

describe('transitionWorkflow', () => {
  it('appends a transition and updates state', () => {
    const ctx = makeCtx();
    const { story } = normalizeCitizenInput('matter', ctx);
    const m0 = createEmptyLegalMatter(ctx, { story });
    const m1 = transitionWorkflow(m0, ctx, {
      to: 'classifying',
      reason: 'Starting classification',
      actor: { kind: 'agent' },
    });
    expect(m1.workflow.state).toBe('classifying');
    expect(m1.workflow.history).toHaveLength(1);
    expect(m1.workflow.history[0]?.from).toBe('draft_intake');
    expect(m1.workflow.history[0]?.to).toBe('classifying');
  });
});

describe('serializeMatter / deserializeMatter', () => {
  it('round-trips a fully populated matter', () => {
    const ctx = makeCtx();
    const { story } = normalizeCitizenInput('round trip test', ctx);
    const m0 = createEmptyLegalMatter(ctx, { story, primaryDomain: 'consumer_law' });
    const m1 = addFact(m0, ctx, {
      kind: 'event',
      summary: 'A',
      narrative: 'B',
      asserted: true,
      disputed: false,
      involvedPartyIds: [],
      supportingEvidenceIds: [],
      tags: [],
      metadata: {},
    });
    const json = serializeMatter(m1, { pretty: true });
    const parsed = deserializeMatter(json);
    expect(parsed).toEqual(m1);
  });

  it('serializeMatter rejects unserialisable input', () => {
    expect(() =>
      serializeMatter({ id: 'mtr_x' } as never),
    ).toThrow();
  });
});

describe('schema invariants', () => {
  it('rejects multiple primary routings', () => {
    const ctx = makeCtx();
    const { story } = normalizeCitizenInput('m', ctx);
    let matter = createEmptyLegalMatter(ctx, { story });
    matter = addRouting(matter, ctx, {
      authority: 'CIMER',
      jurisdiction: 'TR',
      channel: 'online_portal',
      rationale: 'r1',
      confidence: 0.8,
      isPrimary: true,
    });
    expect(() =>
      addRouting(matter, ctx, {
        authority: 'KVKK_AUTHORITY',
        jurisdiction: 'TR',
        channel: 'online_portal',
        rationale: 'r2',
        confidence: 0.7,
        isPrimary: true,
      }),
    ).toThrow();
  });

  it('rejects multiple self-parties', () => {
    const ctx = makeCtx();
    const { story } = normalizeCitizenInput('m', ctx);
    let matter = createEmptyLegalMatter(ctx, { story });
    matter = addParty(matter, ctx, {
      role: 'claimant',
      kind: 'natural_person',
      displayName: 'A',
      isSelf: true,
      identifiers: [],
      metadata: {},
    });
    expect(() =>
      addParty(matter, ctx, {
        role: 'co_claimant',
        kind: 'natural_person',
        displayName: 'B',
        isSelf: true,
        identifiers: [],
        metadata: {},
      }),
    ).toThrow();
  });
});

describe('catalogues', () => {
  it('all known domain keyword targets are in the canonical list', () => {
    for (const [, domain] of TR_DOMAIN_KEYWORDS) {
      expect(isKnownLegalDomain(domain)).toBe(true);
    }
  });

  it('non-empty canonical lists', () => {
    expect(KNOWN_LEGAL_DOMAINS.length).toBeGreaterThan(5);
    expect(KNOWN_LEGAL_WORKFLOW_TYPES.length).toBeGreaterThan(5);
    expect(KNOWN_AUTHORITY_TYPES.length).toBeGreaterThan(5);
    expect(KNOWN_EVIDENCE_TYPES.length).toBeGreaterThan(5);
  });

  it('isTerminalWorkflowState identifies the closed states', () => {
    expect(isTerminalWorkflowState('closed_success')).toBe(true);
    expect(isTerminalWorkflowState('closed_failure')).toBe(true);
    expect(isTerminalWorkflowState('closed_abandoned')).toBe(true);
    expect(isTerminalWorkflowState('drafting')).toBe(false);
  });
});

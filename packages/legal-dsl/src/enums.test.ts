import { describe, expect, it } from 'vitest';
import {
  idSchema,
  ID_PREFIXES,
  defaultIdFactory,
  sequentialIdFactory,
  JurisdictionCodeSchema,
  LegalDomainSchema,
  LegalWorkflowTypeSchema,
  WorkflowStateSchema,
  AuthorityTypeSchema,
  EvidenceTypeSchema,
  PartyRoleSchema,
  PartyKindSchema,
  FactKindSchema,
  ClaimKindSchema,
  LegalIssueCodeSchema,
  PetitionSectionTypeSchema,
  RiskLevelSchema,
  RiskCategorySchema,
  QuestionKindSchema,
  OutputFormatSchema,
  OutputStatusSchema,
  IntakeChannelSchema,
  LanguageCodeSchema,
  DispatchChannelSchema,
} from './index.js';

describe('idSchema', () => {
  it('accepts an id with the correct prefix', () => {
    expect(idSchema(ID_PREFIXES.matter).safeParse('mtr_abc123').success).toBe(true);
  });
  it('rejects an id with the wrong prefix', () => {
    expect(idSchema(ID_PREFIXES.matter).safeParse('fct_abc123').success).toBe(false);
  });
  it('rejects an id without an underscore', () => {
    expect(idSchema(ID_PREFIXES.matter).safeParse('mtrabc123').success).toBe(false);
  });
});

describe('idFactory', () => {
  it('defaultIdFactory produces ids with the correct prefix', () => {
    const id = defaultIdFactory.next(ID_PREFIXES.matter);
    expect(id.startsWith('mtr_')).toBe(true);
    expect(id.length).toBeGreaterThan(5);
  });

  it('sequentialIdFactory is deterministic per prefix', () => {
    const f = sequentialIdFactory();
    expect(f.next(ID_PREFIXES.matter)).toBe('mtr_0001');
    expect(f.next(ID_PREFIXES.matter)).toBe('mtr_0002');
    expect(f.next(ID_PREFIXES.fact)).toBe('fct_0001');
  });
});

describe('zod enums round-trip well-known values', () => {
  const cases = [
    [JurisdictionCodeSchema, 'TR'],
    [LegalDomainSchema, 'consumer_law'],
    [LegalWorkflowTypeSchema, 'cimer_complaint'],
    [WorkflowStateSchema, 'drafting'],
    [AuthorityTypeSchema, 'KVKK_AUTHORITY'],
    [EvidenceTypeSchema, 'screenshot'],
    [PartyRoleSchema, 'claimant'],
    [PartyKindSchema, 'natural_person'],
    [FactKindSchema, 'event'],
    [ClaimKindSchema, 'monetary_compensation'],
    [LegalIssueCodeSchema, 'unsolicited_marketing'],
    [PetitionSectionTypeSchema, 'facts'],
    [RiskLevelSchema, 'high'],
    [RiskCategorySchema, 'deadline_imminent'],
    [QuestionKindSchema, 'short_text'],
    [OutputFormatSchema, 'docx'],
    [OutputStatusSchema, 'pending'],
    [IntakeChannelSchema, 'web'],
    [LanguageCodeSchema, 'tr'],
    [DispatchChannelSchema, 'online_portal'],
  ] as const;
  for (const [schema, value] of cases) {
    it(`accepts ${value}`, () => {
      expect(schema.safeParse(value).success).toBe(true);
    });
    it(`rejects garbage instead of ${value}`, () => {
      expect(schema.safeParse('___bogus___').success).toBe(false);
    });
  }
});

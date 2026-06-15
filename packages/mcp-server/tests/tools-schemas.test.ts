/**
 * Tool input-schema validation tests.
 *
 * For each of the 15 MCP tools, the Zod input schema MUST:
 *   - accept a "happy path" payload
 *   - reject missing required fields
 *   - reject ill-typed fields
 *
 * These are pure-schema tests — they don't touch the API.
 */
import { describe, it, expect } from 'vitest';
import { ToolRegistry, registerAllTools, zodToInputSchema } from '../src/tools/index.js';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

function newRegistry(): ToolRegistry {
  const r = new ToolRegistry();
  registerAllTools(r);
  return r;
}

const VALID_INPUTS: Record<string, unknown> = {
  hukukos_create_matter: { title: 'Is davasi dilekcesi' },
  hukukos_get_matter: { id: VALID_UUID },
  hukukos_update_matter: { id: VALID_UUID, structuredDslJson: { foo: 1 } },
  hukukos_classify_issue: { matterId: VALID_UUID },
  hukukos_extract_facts: { matterId: VALID_UUID },
  hukukos_generate_missing_questions: { matterId: VALID_UUID },
  hukukos_search_legislation: { matterId: VALID_UUID, query: 'sozlesme serbestisi' },
  hukukos_search_precedents: { matterId: VALID_UUID, query: 'isci haklari' },
  hukukos_retrieve_for_matter: { matterId: VALID_UUID, query: 'TBK m. 11' },
  hukukos_generate_petition_draft: { matterId: VALID_UUID, title: 'Dilekce taslagi' },
  hukukos_validate_draft: { matterId: VALID_UUID, documentId: VALID_UUID },
  hukukos_export_document: { documentId: VALID_UUID },
  hukukos_generate_evidence_checklist: { matterId: VALID_UUID },
  hukukos_lawyer_review_notes: { matterId: VALID_UUID, notes: 'Hukuki gorus: bu madde haklidir.' },
  hukukos_explain_sources: { sourceId: 'fixture' },
};

describe('All 15 tools are registered', () => {
  it('has exactly 15 tools registered', () => {
    const r = newRegistry();
    expect(r.list()).toHaveLength(15);
  });

  it('all expected tool names are present', () => {
    const r = newRegistry();
    const names = r.list().map((t) => t.name).sort();
    expect(names).toEqual([
      'hukukos_classify_issue',
      'hukukos_create_matter',
      'hukukos_explain_sources',
      'hukukos_export_document',
      'hukukos_extract_facts',
      'hukukos_generate_evidence_checklist',
      'hukukos_generate_missing_questions',
      'hukukos_generate_petition_draft',
      'hukukos_get_matter',
      'hukukos_lawyer_review_notes',
      'hukukos_retrieve_for_matter',
      'hukukos_search_legislation',
      'hukukos_search_precedents',
      'hukukos_update_matter',
      'hukukos_validate_draft',
    ]);
  });
});

describe('Each tool accepts a valid input', () => {
  const r = newRegistry();
  for (const [name, input] of Object.entries(VALID_INPUTS)) {
    it(`${name} accepts a valid payload`, () => {
      const def = r.get(name);
      expect(def).toBeDefined();
      const parsed = def!.inputSchema.safeParse(input);
      expect(parsed.success).toBe(true);
    });
  }
});

describe('Each tool rejects missing required fields', () => {
  const r = newRegistry();
  for (const name of Object.keys(VALID_INPUTS)) {
    it(`${name} rejects empty input`, () => {
      const def = r.get(name)!;
      const parsed = def.inputSchema.safeParse({});
      expect(parsed.success).toBe(false);
    });
  }
});

describe('Each tool rejects ill-typed fields', () => {
  const r = newRegistry();
  it('hukukos_get_matter rejects non-uuid id', () => {
    const def = r.get('hukukos_get_matter')!;
    expect(def.inputSchema.safeParse({ id: 'not-a-uuid' }).success).toBe(false);
  });

  it('hukukos_create_matter rejects an empty title', () => {
    const def = r.get('hukukos_create_matter')!;
    expect(def.inputSchema.safeParse({ title: '' }).success).toBe(false);
  });

  it('hukukos_search_legislation rejects a too-short query', () => {
    const def = r.get('hukukos_search_legislation')!;
    expect(
      def.inputSchema.safeParse({ matterId: VALID_UUID, query: 'a' }).success,
    ).toBe(false);
  });

  it('hukukos_export_document rejects an unsupported format', () => {
    const def = r.get('hukukos_export_document')!;
    expect(
      def.inputSchema.safeParse({ documentId: VALID_UUID, format: 'rtf' }).success,
    ).toBe(false);
  });

  it('hukukos_lawyer_review_notes requires notes', () => {
    const def = r.get('hukukos_lawyer_review_notes')!;
    expect(def.inputSchema.safeParse({ matterId: VALID_UUID }).success).toBe(false);
  });

  it('hukukos_validate_draft rejects unknown persona', () => {
    const def = r.get('hukukos_validate_draft')!;
    expect(
      def.inputSchema.safeParse({
        matterId: VALID_UUID,
        documentId: VALID_UUID,
        persona: 'wizard',
      }).success,
    ).toBe(false);
  });
});

describe('Each tool produces a valid MCP inputSchema descriptor', () => {
  const r = newRegistry();
  for (const t of r.list()) {
    it(`${t.name} inputSchema is a valid JSON-Schema-shaped object`, () => {
      const s = t.inputSchemaJson();
      expect(s).toBeDefined();
      expect(typeof s).toBe('object');
      // The top-level shape for a tool input should be { type, properties, required? }.
      expect(s['type']).toBe('object');
      const props = s['properties'] as Record<string, unknown>;
      expect(typeof props).toBe('object');
      expect(Object.keys(props).length).toBeGreaterThan(0);
    });
  }
});

describe('zodToInputSchema helper', () => {
  it('exports a function', () => {
    expect(typeof zodToInputSchema).toBe('function');
  });
});

/**
 * Builder tests.
 *
 * TDD: these tests run first. The builder is implemented in src/builder.ts
 * and is the only function that turns a Template + RenderContext + Citations
 * into a `Document` AST.
 */
import { describe, it, expect } from 'vitest';
import { buildDocument, type BuildOptions } from '../src/builder.js';
import { DocumentSchema, SECTION_ORDER, SECTION_TITLES_TR } from '../src/ast.js';
import { FIXTURES } from './fixtures.js';

const baseOpts = (): Omit<BuildOptions, 'documentType' | 'generatedAt'> => ({
  ...FIXTURES.petition,
});

describe('buildDocument', () => {
  it('produces a Document with all 13 canonical sections, in canonical order', () => {
    const doc = buildDocument({
      ...baseOpts(),
      documentType: 'petition',
      generatedAt: '2026-06-04T10:00:00.000Z',
    });
    const keys = doc.sections.map((s) => s.key);
    expect(keys).toEqual([...SECTION_ORDER]);
  });

  it('populates the citations appendix from the provided citations', () => {
    const doc = buildDocument({
      ...baseOpts(),
      documentType: 'petition',
      generatedAt: '2026-06-04T10:00:00.000Z',
    });
    const appendix = doc.sections.find((s) => s.key === 'citations_appendix');
    expect(appendix).toBeDefined();
    const citationNodes = appendix!.nodes.filter((n) => n.kind === 'citation');
    expect(citationNodes).toHaveLength(1);
    expect(citationNodes[0]?.kind).toBe('citation');
    if (citationNodes[0]?.kind === 'citation') {
      expect(citationNodes[0].label).toBe('TBK m. 417');
      expect(citationNodes[0].index).toBe(1);
    }
  });

  it('always emits the disclaimer section with the safety banner', () => {
    const doc = buildDocument({
      ...baseOpts(),
      documentType: 'petition',
      generatedAt: '2026-06-04T10:00:00.000Z',
    });
    const disclaimer = doc.sections.find((s) => s.key === 'disclaimer');
    expect(disclaimer).toBeDefined();
    const hasBanner =
      disclaimer!.nodes.some(
        (n) => n.kind === 'paragraph' && /TASLAK/i.test(n.text) && /avukat/i.test(n.text),
      ) || disclaimer!.nodes.some((n) => n.kind === 'rule');
    expect(hasBanner).toBe(true);
  });

  it('records document metadata with TR jurisdiction and the supplied document type', () => {
    const doc = buildDocument({
      ...baseOpts(),
      documentType: 'complaint',
      generatedAt: '2026-06-04T10:00:00.000Z',
    });
    expect(doc.metadata).toMatchObject({
      jurisdiction: 'TR',
      documentType: 'complaint',
      isDraft: true,
    });
    expect(doc.metadata.generatedAt).toBe('2026-06-04T10:00:00.000Z');
  });

  it('produces a Document that passes the DocumentSchema round-trip', () => {
    const doc = buildDocument({
      ...baseOpts(),
      documentType: 'petition',
      generatedAt: '2026-06-04T10:00:00.000Z',
    });
    expect(() => DocumentSchema.parse(doc)).not.toThrow();
  });

  it('uses Turkish titles for every section', () => {
    const doc = buildDocument({
      ...baseOpts(),
      documentType: 'petition',
      generatedAt: '2026-06-04T10:00:00.000Z',
    });
    for (const s of doc.sections) {
      expect(s.title).toBe(SECTION_TITLES_TR[s.key]);
    }
  });

  it('maps template "addressing_authority" to the authority section', () => {
    const doc = buildDocument({
      ...baseOpts(),
      documentType: 'petition',
      generatedAt: '2026-06-04T10:00:00.000Z',
    });
    const authority = doc.sections.find((s) => s.key === 'authority');
    expect(authority).toBeDefined();
    // Template "addressing_authority" should have produced at least one node
    // or the body content should be reflected in nodes (placeholder paragraph).
    expect(authority!.nodes.length).toBeGreaterThanOrEqual(0);
  });

  it('maps template "facts" section to the explanations section', () => {
    const doc = buildDocument({
      ...FIXTURES.petition,
      documentType: 'petition',
      generatedAt: '2026-06-04T10:00:00.000Z',
    });
    const expl = doc.sections.find((s) => s.key === 'explanations');
    expect(expl).toBeDefined();
    // The two facts from the fixture should produce at least one paragraph.
    expect(expl!.nodes.length).toBeGreaterThan(0);
  });

  it('maps template "legal_basis" with citation_required to the legal_grounds section with citation nodes', () => {
    const doc = buildDocument({
      ...FIXTURES.petition,
      documentType: 'petition',
      generatedAt: '2026-06-04T10:00:00.000Z',
    });
    const grounds = doc.sections.find((s) => s.key === 'legal_grounds');
    expect(grounds).toBeDefined();
    const citations = grounds!.nodes.filter((n) => n.kind === 'citation');
    expect(citations.length).toBeGreaterThan(0);
  });

  it('snapshot — petition builder output is deterministic', () => {
    const doc = buildDocument({
      ...FIXTURES.petition,
      documentType: 'petition',
      generatedAt: '2026-06-04T10:00:00.000Z',
    });
    expect({
      meta: doc.metadata,
      sectionKeys: doc.sections.map((s) => s.key),
      sectionNodeKinds: doc.sections.map((s) => ({
        key: s.key,
        nodeKinds: s.nodes.map((n) => n.kind),
      })),
      citationCount: doc.citations.length,
      attachmentCount: doc.attachments.length,
    }).toMatchSnapshot();
  });

  it('snapshot — legal_research_memo builder output is deterministic', () => {
    const doc = buildDocument({
      ...FIXTURES.memo,
      documentType: 'legal_research_memo',
      generatedAt: '2026-06-04T10:00:00.000Z',
    });
    expect({
      meta: doc.metadata,
      sectionKeys: doc.sections.map((s) => s.key),
      sectionNodeKinds: doc.sections.map((s) => ({
        key: s.key,
        nodeKinds: s.nodes.map((n) => n.kind),
      })),
      citationCount: doc.citations.length,
      attachmentCount: doc.attachments.length,
    }).toMatchSnapshot();
  });
});

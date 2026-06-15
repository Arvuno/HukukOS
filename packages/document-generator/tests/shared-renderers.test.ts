/**
 * Tests for the shared renderers: version metadata and citation appendix.
 * The same functions are used internally by every format-specific renderer
 * so the output is tested once at the helper level.
 */
import { describe, it, expect } from 'vitest';
import { renderVersionMetadata } from '../src/renderers/metadata.js';
import { renderCitationAppendix } from '../src/renderers/citation-appendix.js';
import type { Document } from '../src/ast.js';
import { buildDocument } from '../src/builder.js';
import { FIXTURES } from './fixtures.js';

const baseDoc = (): Document =>
  buildDocument({
    ...FIXTURES.petition,
    documentType: 'petition',
    generatedAt: '2026-06-04T10:00:00.000Z',
  });

describe('renderVersionMetadata', () => {
  it('contains template id, version, jurisdiction, tone, document type, generated-at, and the draft marker', () => {
    const out = renderVersionMetadata(baseDoc());
    expect(out).toContain('tr-test-petition');
    expect(out).toContain('1.0.0');
    expect(out).toContain('TR');
    expect(out).toContain('TASLAK');
    expect(out).toContain('petition');
    expect(out).toContain('2026');
  });

  it('is deterministic — same Document → same string', () => {
    const a = renderVersionMetadata(baseDoc());
    const b = renderVersionMetadata(baseDoc());
    expect(a).toBe(b);
  });

  it('snapshot', () => {
    expect(renderVersionMetadata(baseDoc())).toMatchSnapshot();
  });
});

describe('renderCitationAppendix', () => {
  it('produces a numbered list, one entry per citation', () => {
    const out = renderCitationAppendix(baseDoc());
    const lines = out.split('\n').filter((l) => /^\d+\./.test(l.trim()));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('TBK m. 417');
  });

  it('includes the URL when present', () => {
    const out = renderCitationAppendix(baseDoc());
    expect(out).toContain('mevzuat.gov.tr');
  });

  it('renders the appendix title', () => {
    const out = renderCitationAppendix(baseDoc());
    expect(out).toContain('KAYNAKÇA');
  });

  it('snapshot', () => {
    expect(renderCitationAppendix(baseDoc())).toMatchSnapshot();
  });
});

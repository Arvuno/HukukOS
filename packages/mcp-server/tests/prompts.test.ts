/**
 * Prompt tests.
 *
 * The 5 prompts are static templates — verify that:
 *   - the registry lists exactly 5 prompts
 *   - `buildPrompt` returns a valid `GetPromptResult` shape
 *   - `buildPrompt` rejects missing required args
 *   - the rendered messages are non-empty and language-appropriate
 */
import { describe, it, expect } from 'vitest';
import { buildPrompt, listPromptDefs } from '../src/prompts.js';

describe('Prompt registry', () => {
  it('lists exactly 5 prompts', () => {
    const list = listPromptDefs();
    expect(list).toHaveLength(5);
    const names = list.map((p) => p.name).sort();
    expect(names).toEqual([
      'citizen_intake_prompt',
      'lawyer_review_prompt',
      'legal_source_validation_prompt',
      'petition_drafting_prompt',
      'precedent_research_prompt',
    ]);
  });

  it('every prompt has a non-empty description', () => {
    for (const p of listPromptDefs()) {
      expect(p.description.length).toBeGreaterThan(20);
    }
  });
});

describe('citizen_intake_prompt', () => {
  it('renders with default language=tr', () => {
    const r = buildPrompt('citizen_intake_prompt', {});
    expect(r.messages).toHaveLength(1);
    expect(r.messages[0].role).toBe('user');
    expect(r.messages[0].content.text).toContain('Türkçe');
  });

  it('renders in English when language=en', () => {
    const r = buildPrompt('citizen_intake_prompt', { language: 'en' });
    expect(r.messages[0].content.text).toContain('English');
  });

  it('embeds an initial story when provided', () => {
    const r = buildPrompt('citizen_intake_prompt', {
      language: 'tr',
      initialStory: 'Musterim is yerinde haksiz yere...',
    });
    expect(r.messages[0].content.text).toContain('Musterim is yerinde');
  });
});

describe('lawyer_review_prompt', () => {
  it('requires matterId', () => {
    expect(() => buildPrompt('lawyer_review_prompt', {})).toThrow();
  });

  it('renders with focus note', () => {
    const r = buildPrompt('lawyer_review_prompt', {
      matterId: '11111111-1111-4111-8111-111111111111',
      focus: 'ispat kurallari',
    });
    expect(r.messages[0].content.text).toContain('ispat kurallari');
  });
});

describe('precedent_research_prompt', () => {
  it('requires matterId and issue', () => {
    expect(() => buildPrompt('precedent_research_prompt', { matterId: 'x' })).toThrow();
  });

  it('includes the issue in the rendered message', () => {
    const r = buildPrompt('precedent_research_prompt', {
      matterId: '11111111-1111-4111-8111-111111111111',
      issue: 'TBK 11 sozlesme serbestisi',
    });
    expect(r.messages[0].content.text).toContain('TBK 11');
  });
});

describe('petition_drafting_prompt', () => {
  it('requires matterId, documentType, title', () => {
    expect(() => buildPrompt('petition_drafting_prompt', { matterId: 'x' })).toThrow();
  });

  it('renders when given all required fields', () => {
    const r = buildPrompt('petition_drafting_prompt', {
      matterId: '11111111-1111-4111-8111-111111111111',
      documentType: 'dilekce',
      title: 'Is davasi dilekcesi',
    });
    expect(r.messages[0].content.text).toContain('dilekce');
  });
});

describe('legal_source_validation_prompt', () => {
  it('requires sourceId', () => {
    expect(() => buildPrompt('legal_source_validation_prompt', {})).toThrow();
  });

  it('mentions the sourceId in the rendered message', () => {
    const r = buildPrompt('legal_source_validation_prompt', { sourceId: 'TBK' });
    expect(r.messages[0].content.text).toContain('TBK');
  });
});

describe('unknown prompt', () => {
  it('rejects unknown prompt names', () => {
    expect(() => buildPrompt('nope', {})).toThrow();
  });
});

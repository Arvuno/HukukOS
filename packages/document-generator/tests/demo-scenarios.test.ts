import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Citation, LegalMatter } from '@hukukos/legal-dsl';
import { deserializeMatter } from '@hukukos/legal-dsl';
import { builtInTemplates, type RenderContext } from '@hukukos/templates';
import { buildDocument } from '../src/builder.js';
import { generateMarkdown } from '../src/renderers/markdown.js';
import type { DocumentType } from '../src/ast.js';

interface DemoScenario {
  id: string;
  dslExampleFile: string;
  templateId: string;
}

const here = dirname(fileURLToPath(import.meta.url));
const examplesDir = join(here, '..', '..', 'legal-dsl', 'examples');
const scenarios = JSON.parse(
  readFileSync(join(examplesDir, 'demo-scenarios.json'), 'utf-8'),
) as DemoScenario[];

function toRenderContext(matter: LegalMatter): RenderContext {
  const applicant = matter.parties.find((party) => party.isSelf);
  const respondent = matter.parties.find((party) => !party.isSelf);
  return {
    fields: {
      kurum: matter.routing[0]?.authorityLabel ?? matter.routing[0]?.authority ?? matter.title ?? 'Kurum',
      konu: matter.title ?? matter.intake.workingTitle,
      tarih: matter.updatedAt.slice(0, 10),
      ad_soyad: applicant?.displayName ?? 'Başvurucu',
      adres: 'Ankara / Türkiye',
      karsi_taraf: respondent?.displayName ?? '',
      metin: matter.petitionSections.map((section) => `${section.title}: ${section.body}`).join('\n\n'),
    },
    facts: matter.facts.map((fact) => ({
      id: fact.id,
      kind: fact.kind,
      summary: fact.summary,
    })),
    citations: matter.legalSources.map((source) => ({
      id: source.id,
      kind: 'statute',
      passage: `${source.label} — ${source.passageQuote}`,
    })),
  };
}

function toCitations(matter: LegalMatter): Citation[] {
  return matter.legalSources.map((source) => ({
    id: source.id,
    sourceId: source.id,
    label: source.label,
    quote: source.passageQuote,
    url: source.url,
  }));
}

function toDocumentType(templateId: string): DocumentType {
  if (templateId === 'tr-cease-and-desist-notice') return 'notice';
  if (templateId === 'tr-cimer-complaint' || templateId === 'tr-kvkk-application' || templateId === 'tr-consumer-arbitration-application' || templateId === 'tr-bank-internal-complaint') {
    return 'complaint';
  }
  return 'petition';
}

describe('demo scenario document snapshots', () => {
  for (const scenario of scenarios) {
    it(`renders deterministic markdown for ${scenario.id}`, () => {
      const matter = deserializeMatter(
        readFileSync(join(examplesDir, scenario.dslExampleFile), 'utf-8'),
      );
      const template = builtInTemplates.find((candidate) => candidate.template_id === scenario.templateId);
      expect(template).toBeTruthy();
      if (!template) return;

      const document = buildDocument({
        template,
        context: toRenderContext(matter),
        citations: toCitations(matter),
        documentType: toDocumentType(scenario.templateId),
        generatedAt: '2026-06-14T12:00:00.000Z',
      });

      const markdown = generateMarkdown(document);
      expect(markdown).toContain(template.title);
      expect(markdown).toContain('TASLAK');
      expect(markdown).toMatchSnapshot();
    });
  }
});

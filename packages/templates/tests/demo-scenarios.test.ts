import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deserializeMatter, type LegalMatter } from '@hukukos/legal-dsl';
import { builtInTemplates } from '../src/built-in.js';
import { buildSections } from '../src/section-builder.js';
import { renderTemplate } from '../src/render.js';

interface DemoScenario {
  id: string;
  title: string;
  dslExampleFile: string;
  templateId: string;
}

const here = dirname(fileURLToPath(import.meta.url));
const examplesDir = join(here, '..', '..', 'legal-dsl', 'examples');
const scenarios = JSON.parse(
  readFileSync(join(examplesDir, 'demo-scenarios.json'), 'utf-8'),
) as DemoScenario[];

function toRenderContext(matter: LegalMatter) {
  const applicant = matter.parties.find((party) => party.isSelf);
  const respondent = matter.parties.find((party) => !party.isSelf);
  return {
    fields: {
      kurum: matter.routing[0]?.authorityLabel ?? matter.routing[0]?.authority ?? matter.title,
      konu: matter.title,
      tarih: matter.updatedAt.slice(0, 10),
      ad_soyad: applicant?.displayName ?? 'Başvurucu',
      adres: 'Ankara / Türkiye',
      karsi_taraf: respondent?.displayName ?? '',
      metin: matter.facts.map((fact) => fact.narrative).join('\n\n'),
      aciklama: matter.intake.normalizedSummary,
      talep: matter.claims.map((claim) => claim.title).join(', '),
    },
    facts: matter.facts.map((fact) => ({
      id: fact.id,
      kind: fact.kind,
      summary: fact.summary,
    })),
    citations: matter.legalSources.map((source) => ({
      id: source.id,
      kind: 'statute' as const,
      passage: `${source.label} — ${source.passageQuote}`,
    })),
  };
}

describe('template rendering for demo scenarios', () => {
  for (const scenario of scenarios) {
    it(`renders ${scenario.id} with ${scenario.templateId}`, () => {
      const matter = deserializeMatter(
        readFileSync(join(examplesDir, scenario.dslExampleFile), 'utf-8'),
      );
      const template = builtInTemplates.find((candidate) => candidate.template_id === scenario.templateId);
      expect(template).toBeTruthy();
      if (!template) return;

      const context = toRenderContext(matter);
      const plan = buildSections(template, context);
      const out = renderTemplate(template, context, plan);

      expect(out.template_id).toBe(scenario.templateId);
      expect(out.blocks.length).toBeGreaterThan(0);
      expect(out.safety_banner.length).toBeGreaterThan(0);
      expect(out.metadata.jurisdiction).toBe('TR');
    });
  }
});

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deserializeMatter } from './utils.js';

interface DemoScenario {
  id: string;
  title: string;
  dslExampleFile: string;
  expectedAuthorityRoute: { authority: string; channel: string };
  missingQuestions: string[];
  evidenceChecklist: Array<{ label: string; required: boolean }>;
  validationWarnings: string[];
}

const here = dirname(fileURLToPath(import.meta.url));
const examplesDir = join(here, '..', 'examples');
const scenarios = JSON.parse(
  readFileSync(join(examplesDir, 'demo-scenarios.json'), 'utf-8'),
) as DemoScenario[];

describe('demo scenario corpus', () => {
  it('contains the expected seven demo scenarios', () => {
    expect(scenarios).toHaveLength(7);
    expect(scenarios.map((scenario) => scenario.id)).toEqual([
      'iys-spam-bank-calls',
      'defective-product-consumer',
      'landlord-deposit-dispute',
      'unpaid-salary',
      'cimer-public-institution',
      'kvkk-data-deletion-request',
      'generic-administrative-objection',
    ]);
  });

  for (const scenario of scenarios) {
    it(`keeps ${scenario.id} aligned with its Legal DSL example`, () => {
      const matter = deserializeMatter(
        readFileSync(join(examplesDir, scenario.dslExampleFile), 'utf-8'),
      );

      expect(matter.metadata.exampleId).toBe(scenario.id);
      expect(matter.intake.rawInput.length).toBeGreaterThan(40);
      expect(matter.routing[0]?.authority).toBe(scenario.expectedAuthorityRoute.authority);
      expect(matter.routing[0]?.channel).toBe(scenario.expectedAuthorityRoute.channel);
      expect(scenario.evidenceChecklist.length).toBeGreaterThan(0);
      expect(scenario.validationWarnings.length).toBeGreaterThan(0);
      expect(matter.outputs.every((output) => output.isDraft)).toBe(true);

      if (scenario.missingQuestions.length === 0) {
        expect(matter.missingQuestions).toHaveLength(0);
      } else {
        expect(matter.missingQuestions.length).toBeGreaterThan(0);
      }
    });
  }
});

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deserializeMatter } from '@hukukos/legal-dsl';
import { createBuiltInToolRegistry } from './workflows/tools.js';
import type { ToolContext } from './tool.js';

interface DemoScenario {
  id: string;
  title: string;
  dslExampleFile: string;
  templateId: string;
  expectedSuggestedAuthority: string;
}

const here = dirname(fileURLToPath(import.meta.url));
const examplesDir = join(here, '..', '..', 'legal-dsl', 'examples');
const scenarios = JSON.parse(
  readFileSync(join(examplesDir, 'demo-scenarios.json'), 'utf-8'),
) as DemoScenario[];

const ctx: ToolContext = {
  runId: 'run_demo',
  matterId: 'mtr_demo',
  persona: 'lawyer_co_pilot',
  progress() {},
  warn() {},
};

describe('demo scenario workflow tools', () => {
  it('suggests the expected authority and picks the expected template for each scenario', async () => {
    const registry = createBuiltInToolRegistry();
    const suggest = registry.get('suggest-authorities');
    const pick = registry.get('pick-template');

    expect(suggest).toBeTruthy();
    expect(pick).toBeTruthy();

    for (const scenario of scenarios) {
      const matter = deserializeMatter(
        readFileSync(join(examplesDir, scenario.dslExampleFile), 'utf-8'),
      );

      const suggestion = await suggest!.invoke(
        {
          classification: {
            primaryDomain: matter.primaryDomain,
            workflowType: matter.workflow.type,
          },
        },
        ctx,
      ) as { candidates: Array<{ authority: string }> };

      expect(suggestion.candidates[0]?.authority).toBe(scenario.expectedSuggestedAuthority);

      const picked = await pick!.invoke(
        {
          domain: matter.primaryDomain,
          workflowType: matter.workflow.type,
        },
        ctx,
      ) as { templateId: string; title: string; placeholders: Array<{ name: string; description: string }> };

      expect(picked.templateId).toBe(scenario.templateId);
      expect(picked.title.length).toBeGreaterThan(0);
      expect(Array.isArray(picked.placeholders)).toBe(true);
    }
  });
});

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deserializeMatter } from '@hukukos/legal-dsl';
import { buildService } from './helpers.js';

interface DemoScenario {
  id: string;
  dslExampleFile: string;
  retrievalFixture: {
    hits: Array<{
      sourceId: string;
      documentId: string;
      chunkId: string;
      score: number;
      text: string;
      headingPath: string[];
      sourceMeta: { isActive: boolean; officialIdentifier: string };
    }>;
  };
}

const here = dirname(fileURLToPath(import.meta.url));
const examplesDir = join(here, '..', '..', '..', '..', 'legal-dsl', 'examples');
const scenarios = JSON.parse(
  readFileSync(join(examplesDir, 'demo-scenarios.json'), 'utf-8'),
) as DemoScenario[];

describe('demo scenario retrieval fixtures', () => {
  for (const scenario of scenarios) {
    it(`retrieves grounded rows for ${scenario.id}`, async () => {
      const matter = deserializeMatter(
        readFileSync(join(examplesDir, scenario.dslExampleFile), 'utf-8'),
      );
      const { svc } = buildService({
        ftsHits: scenario.retrievalFixture.hits,
      });

      const result = await svc.retrieveForMatter(matter);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.rows.length).toBeGreaterThan(0);
      expect(
        result.value.rows.every((row) =>
          scenario.retrievalFixture.hits.some((hit) => hit.sourceId === row.sourceId),
        ),
      ).toBe(true);
    });
  }
});

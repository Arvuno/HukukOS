import { type Job } from 'bullmq';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { generateDocx } from '@hukukos/document-generator';
import type { Citation } from '@hukukos/legal-dsl';
import { builtInTemplates, renderTemplate, type RenderResult } from '@hukukos/templates';
import type { DocumentGenerationJob } from '../queue.js';

export interface ProcessorContext {
  artifactDir: string;
  log: { info: (o: object, m?: string) => void; error: (o: object, m?: string) => void };
}

export function handleDocumentGeneration(ctx: ProcessorContext) {
  return async (job: Job<DocumentGenerationJob>): Promise<{ filename: string; bytes: number }> => {
    const tpl = builtInTemplates.find((t) => t.id === job.data.templateId);
    if (!tpl) {
      throw new Error(`Unknown template: ${job.data.templateId}`);
    }
    const rendered: RenderResult = renderTemplate(tpl, job.data.values);
    const citations: Citation[] = job.data.citations.map((c) => ({
      id: c.id,
      sourceId: c.id,
      label: c.label,
      quote: c.quote,
      url: c.url,
    }));
    const out = await generateDocx({
      rendered,
      citations,
      filenameHint: job.data.filenameHint,
    });

    await mkdir(ctx.artifactDir, { recursive: true });
    const target = path.join(ctx.artifactDir, out.filename);
    await writeFile(target, out.buffer);
    ctx.log.info({ jobId: job.id, target, bytes: out.buffer.length }, 'document generated');
    return { filename: out.filename, bytes: out.buffer.length };
  };
}

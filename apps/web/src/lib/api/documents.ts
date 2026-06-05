import { z } from 'zod';
import { request } from './client';
import { Document, DocumentList, DocumentVersion, ExportResponse } from './schemas/document';
import type { ExportRequestT } from './schemas/document';

export const documents = {
  listForMatter: (matterId: string, signal?: AbortSignal) =>
    request(DocumentList, 'GET', `/v1/matters/${matterId}/documents`, undefined, { signal }),

  get: (id: string, signal?: AbortSignal) =>
    request(Document, 'GET', `/v1/documents/${id}`, undefined, { signal }),

  create: (matterId: string, body: {
    documentType: string; title: string;
    bodyJson?: Record<string, unknown>; plainText?: string;
    generatedFromSourcesJson?: { sourceId: string; locator?: string; quote?: string }[];
    generatedFromEvidenceJson?: { evidenceId: string; locator?: string }[];
  }, signal?: AbortSignal) =>
    request(Document, 'POST', `/v1/matters/${matterId}/documents`, body, { signal }),

  appendVersion: (id: string, body: {
    bodyJson?: Record<string, unknown>; plainText?: string;
  }, signal?: AbortSignal) =>
    request(DocumentVersion, 'POST', `/v1/documents/${id}/versions`, body, { signal }),

  versions: (id: string, signal?: AbortSignal) =>
    request(z.array(DocumentVersion), 'GET', `/v1/documents/${id}/versions`, undefined, { signal }),

  export: (id: string, body: ExportRequestT, signal?: AbortSignal) =>
    request(ExportResponse, 'POST', `/v1/documents/${id}/export`, body, { signal }),
};

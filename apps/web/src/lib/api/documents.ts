import type { z } from 'zod';
import { request } from './client';
import { Document, DocumentList, type ExportRequest, ExportResponse } from './schemas/document';

export const documents = {
  listForMatter: (matterId: string, signal?: AbortSignal) =>
    request(DocumentList, 'GET', `/matters/${matterId}/documents`, undefined, { signal }),
  get: (id: string, signal?: AbortSignal) => request(Document, 'GET', `/documents/${id}`, undefined, { signal }),
  export: (id: string, body: z.infer<typeof ExportRequest>) =>
    request(ExportResponse, 'POST', `/documents/${id}/export`, body),
};

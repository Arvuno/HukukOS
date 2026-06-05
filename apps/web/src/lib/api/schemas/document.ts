import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';

export const DocumentStatus = z.enum(['draft', 'in_review', 'final']);
export type DocumentStatusT = z.infer<typeof DocumentStatus>;

export const Marginalium = z.object({
  id: Id,
  type: z.enum(['comment', 'source', 'warning', 'edit']),
  body: NonEmptyString,
  anchor: z.string(),
});
export type MarginaliumT = z.infer<typeof Marginalium>;

export const Document = z.object({
  id: Id,
  matterId: Id,
  title: NonEmptyString,
  status: DocumentStatus,
  format: z.enum(['html', 'docx', 'pdf']),
  body: z.string(), // HTML
  marginalia: z.array(Marginalium),
  version: z.number().int().positive(),
  createdAt: IsoDateString,
  updatedAt: IsoDateString,
});
export type DocumentT = z.infer<typeof Document>;

export const DocumentList = z.array(Document);

export const ExportRequest = z.object({
  format: z.enum(['docx', 'pdf', 'html']),
});
export type ExportRequestT = z.infer<typeof ExportRequest>;

export const ExportResponse = z.object({
  url: z.string().url(),
  format: z.enum(['docx', 'pdf', 'html']),
  expiresAt: IsoDateString,
});
export type ExportResponseT = z.infer<typeof ExportResponse>;

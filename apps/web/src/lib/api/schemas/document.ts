import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';

export const DocumentStatus = z.enum(['draft', 'in_review', 'final']);
export type DocumentStatusT = z.infer<typeof DocumentStatus>;

export const DocumentFormat = z.enum(['html', 'docx', 'pdf']);
export type DocumentFormatT = z.infer<typeof DocumentFormat>;

export const Marginalium = z.object({
  id: Id,
  type: z.enum(['comment', 'source', 'warning', 'edit']),
  body: NonEmptyString,
  anchor: NonEmptyString,
});
export type MarginaliumT = z.infer<typeof Marginalium>;

export const Document = z.object({
  id: Id,
  matterId: Id,
  title: NonEmptyString,
  status: DocumentStatus,
  format: DocumentFormat,
  body: z.string(), // HTML
  marginalia: z.array(Marginalium),
  version: z.number().int().positive(),
  createdAt: IsoDateString,
  updatedAt: IsoDateString,
});
export type DocumentT = z.infer<typeof Document>;

export const DocumentList = z.array(Document);

export const ExportRequest = z.object({
  format: DocumentFormat,
});
export type ExportRequestT = z.infer<typeof ExportRequest>;

export const ExportResponse = z.object({
  url: z.string().url(),
  format: DocumentFormat,
  expiresAt: IsoDateString,
});
export type ExportResponseT = z.infer<typeof ExportResponse>;

export const DocumentVersion = z.object({
  id: Id,
  documentId: Id,
  version: z.number().int().positive(),
  bodyJson: z.record(z.string(), z.unknown()).default({}),
  plainText: z.string().nullable().optional(),
  createdBy: z.string().uuid().optional(),
  createdAt: IsoDateString,
});
export type DocumentVersionT = z.infer<typeof DocumentVersion>;

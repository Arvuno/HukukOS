/**
 * Branded ID types.
 *
 * Using nominal types at the type level prevents mixing IDs of different
 * resources (a UserId is not assignable to a CaseId even though both are
 * strings at runtime).
 */
declare const __brand: unique symbol;
type Brand<T, B> = T & { readonly [__brand]: B };

export type UserId = Brand<string, 'UserId'>;
export type SessionId = Brand<string, 'SessionId'>;
export type CaseId = Brand<string, 'CaseId'>;
export type WorkflowId = Brand<string, 'WorkflowId'>;
export type DocumentId = Brand<string, 'DocumentId'>;
export type SourceId = Brand<string, 'SourceId'>;
export type CitationId = Brand<string, 'CitationId'>;

export const asUserId = (s: string): UserId => s as UserId;
export const asSessionId = (s: string): SessionId => s as SessionId;
export const asCaseId = (s: string): CaseId => s as CaseId;
export const asWorkflowId = (s: string): WorkflowId => s as WorkflowId;
export const asDocumentId = (s: string): DocumentId => s as DocumentId;
export const asSourceId = (s: string): SourceId => s as SourceId;
export const asCitationId = (s: string): CitationId => s as CitationId;

/** ISO 8601 timestamp string. */
export type ISODateString = Brand<string, 'ISODateString'>;
export const asISODateString = (d: Date | string): ISODateString =>
  (typeof d === 'string' ? d : d.toISOString()) as ISODateString;

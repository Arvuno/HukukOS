'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { documents } from '@/lib/api';
import type { DocumentVersionT } from '@/lib/api/schemas/document';

/**
 * Lists immutable versions of a document, newest-first as returned by the API.
 * The HTTP client returns the array directly (the route does not paginate yet).
 *
 * TODO(v1.1): version-browser UI — render a list and allow restore.
 */
export function useDocumentVersions(documentId: string | undefined) {
  return useQuery<DocumentVersionT[]>({
    queryKey: ['document-versions', documentId],
    queryFn: ({ signal }) => documents.versions(documentId!, signal),
    enabled: Boolean(documentId),
  });
}

/**
 * Appends a new immutable DocumentVersion. Each lawyer save produces a new row
 * via POST /v1/documents/:id/versions. On success we invalidate both the
 * versions list (so the version count refreshes) and the document detail (so
 * the latest `version` number on the parent document reflects the new save).
 */
export function useDocumentEdit(documentId: string) {
  const qc = useQueryClient();
  return useMutation<
    DocumentVersionT,
    Error,
    { bodyJson?: Record<string, unknown>; plainText?: string }
  >({
    mutationFn: (body) => documents.appendVersion(documentId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['document-versions', documentId] });
      qc.invalidateQueries({ queryKey: ['documents', documentId] });
    },
  });
}

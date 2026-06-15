# Template and Document Status

## What is implemented

- The template system is real and well-tested. It includes template loading, validation, registry, selection, section building, tone handling, rendering, and built-in Turkish legal templates.
- The document generator package contains renderers for DOCX, PDF, HTML, Markdown, and text.
- The API supports creating generated documents, listing matter documents, fetching documents, and appending versions.
- The worker contains a document-generation processor and queue infrastructure.

## What is partially implemented

- Templates and renderers are more complete than the product export delivery path.
- The worker infrastructure exists, but the document export route exposed to API consumers is still a stub response.
- Generated document records are persisted, but binary artifact generation and delivery are not yet exposed as a completed user-facing flow.

## What is missing

- API-triggered export generation that produces real artifacts and a valid download URL.
- End-to-end artifact lifecycle across API, worker, storage, and user download.
- Production object storage implementation for generated binaries.

## Risks

- Users can request an export and receive a queued acknowledgement without ever getting a document artifact.
- Strong package-level implementation may create a false sense that the export product surface is complete.

## Recommended next actions

- Wire `POST /v1/documents/:id/export` to a worker job and artifact storage.
- Add integration tests for create -> version -> export -> download.
- Decide whether generated files are stored locally, in S3-compatible storage, or both, and implement the production adapter.

## Files inspected

- `packages/templates/src/registry.ts`
- `packages/templates/src/loader.ts`
- `packages/templates/src/selector.ts`
- `packages/templates/src/section-builder.ts`
- `packages/document-generator/src/index.ts`
- `packages/document-generator/src/docx.ts`
- `packages/document-generator/src/renderers/docx.ts`
- `packages/document-generator/src/renderers/pdf.ts`
- `packages/document-generator/src/renderers/html.ts`
- `packages/document-generator/src/renderers/markdown.ts`
- `packages/document-generator/src/renderers/text.ts`
- `apps/api/src/routes/documents.ts`
- `apps/worker/src/processors/document-generation.ts`
- `apps/worker/src/queue.ts`

## Commands run

- `pnpm test`
- `find packages/templates/src packages/document-generator/src -maxdepth 2 -type f | sort`
- `sed -n '1,260p' packages/templates/src/registry.ts`
- `sed -n '1,260p' packages/document-generator/src/index.ts`
- `sed -n '1,260p' apps/api/src/routes/documents.ts`

## Evidence

- `packages/document-generator/src/index.ts` exports the DOCX entrypoint.
- `apps/api/src/routes/documents.ts` explicitly documents export as a stub and returns `downloadUrl: null`.
- The full `pnpm test` run reported:
  - `packages/templates`: `69 passed`
  - `packages/document-generator`: `69 passed`


# Legal DSL — Architecture

> Status: **v1.0 (initial).** The Legal DSL is the canonical, jurisdiction-aware
> domain model that powers every HukukOS workflow. Every generated artefact
> (CIMER complaint, KVKK application, court petition, UYAP draft, …) must be
> traceable back to a single `LegalMatter` defined here.

## 1. Why a DSL?

HukukOS is not a chatbot. A user submits unstructured text; the system has to
produce a draft legal artefact that a lawyer can review. Between those two
endpoints there must be a **structured, inspectable, replayable** representation
of the matter. The Legal DSL is that representation.

It exists to enforce three invariants:

1. **Source-grounded.** No claim in an output is allowed unless it traces to a
   `LegalSourceReference` or `PrecedentReference` whose `passageQuote` came
   from a real retrieval.
2. **Traceable.** Every section of every generated document points back to the
   facts, claims, sources, precedents, and evidence in the matter via typed
   ids — never free-form prose.
3. **Jurisdiction-aware but extensible.** TR is the first-class jurisdiction,
   but no Turkish-law assumption is baked into the type system. New
   jurisdictions can be added without breaking the core types.

## 2. Package layout

```
packages/legal-dsl/
├── src/
│   ├── ids.ts            Branded ids + IdFactory (default + sequential)
│   ├── primitives.ts     ISODateTime, MoneyAmount, ShortLabel, …
│   ├── jurisdiction.ts   JurisdictionCode, LanguageCode
│   ├── domains.ts        LegalDomain + TR_DOMAIN_KEYWORDS heuristic
│   ├── workflows.ts      LegalWorkflowType, WorkflowState, transitions
│   ├── authorities.ts    AuthorityType, AuthorityRouting, DispatchChannel
│   ├── evidence.ts       EvidenceType, Evidence (incl. storage refs)
│   ├── parties.ts        PartyRole, PartyKind, Party
│   ├── facts.ts          FactKind, Fact
│   ├── claims.ts         ClaimKind, Claim
│   ├── issues.ts         LegalIssueCode, LegalIssue
│   ├── sources.ts        LegalSourceReference, PrecedentReference
│   ├── petition.ts       PetitionSectionType, PetitionSection
│   ├── risk.ts           RiskLevel, RiskCategory, RiskFlag
│   ├── missing.ts        MissingInformationQuestion
│   ├── documents.ts      OutputDocumentMetadata (always isDraft: true)
│   ├── intake.ts         UserStory, IntakeChannel
│   ├── matter.ts         LegalMatter (root) + superRefine invariants
│   ├── utils.ts          normalize / create / add / serialize / deserialize
│   ├── statute.ts        (legacy) StatuteRef, ArticleRef, LegalPassage
│   ├── case.ts           (legacy) CaseDecision, UserMatterSchema
│   ├── citation.ts       (legacy) Citation
│   └── index.ts          Public surface
├── examples/             5 hand-authored, schema-validated example matters
└── docs                  (this file lives in docs/architecture/)
```

## 3. The `LegalMatter` shape

A `LegalMatter` is the root aggregate. Every entity it owns is identified by
a branded id with a short, inspectable prefix (`mtr_…`, `fct_…`, `evd_…`).

| Field | Type | Notes |
|---|---|---|
| `id` | `MatterId` | `mtr_…` |
| `schemaVersion` | `'1.0'` | bumped only via documented migration |
| `jurisdiction` | `JurisdictionCode` | `TR` is the default and only supported value at v1.0 |
| `createdAt`, `updatedAt` | ISO 8601 | `updatedAt >= createdAt` enforced |
| `primaryDomain` | `LegalDomain` | one of `KNOWN_LEGAL_DOMAINS` |
| `secondaryDomains` | `LegalDomain[]` | for multi-domain matters (e.g. İYS + KVKK) |
| `workflow` | `WorkflowSnapshot` | `{ type, state, history[] }`, append-only |
| `intake` | `UserStory` | the unedited citizen input + normalised summary |
| `parties` | `Party[]` | at most one with `isSelf: true` |
| `facts` | `Fact[]` | chronological backbone |
| `evidence` | `Evidence[]` | storage refs only, never inline binary |
| `claims` | `Claim[]` | what the user wants |
| `issues` | `LegalIssue[]` | classification, multi-domain capable |
| `routing` | `AuthorityRouting[]` | at most one `isPrimary: true` |
| `legalSources` | `LegalSourceReference[]` | statute / regulation citations |
| `precedents` | `PrecedentReference[]` | court-decision citations |
| `petitionSections` | `PetitionSection[]` | input to the document generator |
| `riskFlags` | `RiskFlag[]` | surfaced to the reviewing lawyer |
| `missingQuestions` | `MissingInformationQuestion[]` | follow-up prompts to the user |
| `outputs` | `OutputDocumentMetadata[]` | always `isDraft: true` |

## 4. Required enums (v1.0)

```
LegalDomain                consumer_law, kvkk_data_protection,
                           commercial_electronic_communication,
                           landlord_tenant, labor_law,
                           administrative_complaint, criminal_complaint,
                           banking_complaint, general_petition, family_law,
                           inheritance_law, tax_law, traffic_administrative,
                           intellectual_property, cybercrime, other

LegalWorkflowType          cimer_complaint, kvkk_application,
                           consumer_arbitration_application, bank_complaint,
                           cease_and_desist_notice, prosecutor_complaint,
                           administrative_objection, court_petition_draft,
                           uyap_ready_draft, btk_iys_complaint,
                           trade_ministry_complaint, employment_complaint,
                           rental_dispute_notice, unspecified, other

AuthorityType              CIMER, KVKK_AUTHORITY, TRADE_MINISTRY,
                           CONSUMER_ARBITRATION_COMMITTEE, PROSECUTOR_OFFICE,
                           CIVIL_COURT, ADMINISTRATIVE_COURT,
                           BANK_INTERNAL_COMPLAINT, BTK, EMPLOYMENT_AGENCY,
                           TAX_OFFICE, LANDLORD_DIRECT,
                           OPPOSING_PARTY_DIRECT, OTHER

EvidenceType               screenshot, call_log, sms, email, contract,
                           invoice, identity_document, bank_record,
                           official_response, witness, photograph, video,
                           audio_recording, medical_report, expert_report,
                           social_media_post, webpage_snapshot, shipment_record,
                           payment_receipt, other
```

Each enum exports a `KNOWN_*` const array and a matching Zod schema. Adapter
extensibility is by design: an entity that does not fit a canonical value uses
the `other` / `OTHER` slot and populates an adjacent `customCode` /
`customAuthorityCode` / `customTypeCode` string. The DSL never has to change
to add a new authority or workflow.

## 5. Jurisdiction extensibility

The DSL is jurisdiction-aware but not jurisdiction-specific.

- `JurisdictionCode` is an enum (`TR`, `EU`, `INTL`). New codes can be added
  without changing entity shapes.
- TR-specific identifiers (TCKN, MERSIS, VKN) live in `PartyIdentifier` as
  `kind` discriminators; non-TR identifiers can be added without breaking the
  schema.
- `TR_DOMAIN_KEYWORDS` is a TR-specific heuristic used by
  `normalizeCitizenInput`. Other jurisdictions can ship their own keyword
  table and inject it (planned for v1.x).
- All statute / case references go through `StatuteRef`, `ArticleRef`,
  `CaseDecision` (legacy v0.1 types preserved for back-compat). These are TR
  by convention today; the jurisdiction key in `LegalSourceReference.ref` is
  the seam for multi-jurisdiction.

## 6. Invariants enforced by `LegalMatterSchema.superRefine`

1. **At most one primary routing.** A matter can propose many routings, but
   only one can be marked `isPrimary: true` at any moment.
2. **At most one self party.** A matter has at most one party with
   `isSelf: true`.
3. **`updatedAt >= createdAt`.**

These are checked at parse time; `addRouting` / `addParty` invoke
`LegalMatterSchema.parse` so violations throw immediately on the offending
call site.

## 7. Utilities

All utilities live in `utils.ts` and are pure: they accept a `MatterContext`
(`{ ids, clock }`) plus inputs and return a new `LegalMatter` without
mutating the input.

| Helper | Purpose |
|---|---|
| `normalizeCitizenInput(raw, ctx, options?)` | Strip control chars, collapse whitespace, run TR keyword heuristic, return `{ story, guessedDomain, domainHints }`. Deterministic — no LLM call. |
| `createEmptyLegalMatter(ctx, opts)` | Build a schema-valid `LegalMatter` from a `UserStory`. |
| `addParty`, `addFact`, `addEvidence`, `addClaim`, `addLegalIssue`, `addRouting`, `addLegalSourceReference`, `addPrecedentReference`, `addPetitionSection`, `addRiskFlag`, `addMissingQuestion`, `addOutputDocument` | Append one entity, re-validate the matter, bump `updatedAt`. |
| `transitionWorkflow(matter, ctx, { to, reason?, actor? })` | Append a `WorkflowTransition` and update `workflow.state`. |
| `serializeMatter(matter, { pretty? })` | Validate then JSON-stringify. |
| `deserializeMatter(input)` | JSON-parse then validate. Throws on either failure. |
| `safeDeserializeMatter(input)` | Same but returns `{ ok: boolean, … }` for HTTP/MCP boundaries. |

`IdFactory` is pluggable. Production code uses `defaultIdFactory` (backed by
`crypto.randomUUID()`); tests use `sequentialIdFactory()` which yields
`mtr_0001`, `mtr_0002`, … deterministically.

## 8. Examples

Five hand-authored, schema-validated example matters live in
`packages/legal-dsl/examples/`. Each is round-tripped through
`deserializeMatter → serializeMatter → deserializeMatter` in `examples.test.ts`.

| File | Domain | Workflow | Authority |
|---|---|---|---|
| `iys-spam-bank-calls.json` | commercial_electronic_communication | btk_iys_complaint | BTK |
| `landlord-deposit-dispute.json` | landlord_tenant | rental_dispute_notice | OPPOSING_PARTY_DIRECT (notary) |
| `defective-product-consumer.json` | consumer_law | consumer_arbitration_application | CONSUMER_ARBITRATION_COMMITTEE |
| `unpaid-salary.json` | labor_law | employment_complaint | EMPLOYMENT_AGENCY |
| `cimer-public-institution.json` | administrative_complaint | cimer_complaint | CIMER |

## 9. Relationship to other packages

- **`packages/legal-sources`** — owns `LegalSourceAdapter`. Its outputs
  (`LegalPassage`) feed `LegalSourceReference.passageQuote` in the DSL.
- **`packages/rag`** — retrieval consumes the DSL's `LegalSourceReference`
  shape via the legacy `LegalPassage` re-export.
- **`packages/agent-engine`** — builds and mutates `LegalMatter` instances as
  it runs its retrieve → reason → answer loop.
- **`packages/document-generator`** — renders `petitionSections` to DOCX/PDF
  and records the result in `outputs[i].storage`. The `isDraft: true`
  literal is the hard invariant from
  [`docs/architecture/overview.md`](./overview.md).
- **`packages/mcp-server`** — uses `serializeMatter` / `deserializeMatter`
  at the tool boundary so MCP clients can post a fully structured matter or
  receive one back.
- **`packages/database`** — persists matters by storing the JSON returned by
  `serializeMatter`; the schema version key in the stored blob is the
  forward-compat anchor.

## 10. Versioning

`CURRENT_DSL_SCHEMA_VERSION` is `'1.0'` and is the only string the schema
accepts in `LegalMatter.schemaVersion`. A future `'1.1'` release that adds
optional fields can ship without a migration; a future `'2.0'` that changes
required field shapes ships with a migration function alongside the schema
bump. Persisted matters carry their version so the migration can be applied
on read.

## 11. What this DSL deliberately does NOT do

- It does **not** call an LLM. `normalizeCitizenInput` is pure regex; richer
  classification belongs in `agent-engine`.
- It does **not** carry binary content. Evidence storage is by reference
  only (`object_storage`, `external_url`, `text_inline ≤ 16 KB`, or
  `placeholder`).
- It does **not** finalise documents. Every `OutputDocumentMetadata` is
  permanently `isDraft: true`. Finalisation lives outside the DSL.
- It does **not** validate jurisdiction-specific identifiers (TCKN checksum,
  MERSIS format). Identifiers are opaque strings; validation is a
  jurisdiction-adapter concern.

## 12. Validation status (last run)

```
typecheck   ✅ tsc --noEmit                              0 errors
test        ✅ vitest run                                79/79 passing
lint        ✅ eslint src                                0 errors / 0 warnings
build       ✅ tsc -p tsconfig.json                      dist/ emitted
downstream  ✅ @hukukos/legal-sources typecheck          0 errors (existing
                                                          re-exports preserved)
```

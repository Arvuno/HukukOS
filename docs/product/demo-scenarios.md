# Demo Scenarios

This document defines the HukukOS demo stories used across package tests, API tests, workflow tests, retrieval fixtures, and document snapshots. The fixtures are intentionally conservative: they rely on statute and authority metadata only, avoid unsafe hardcoded legal claims, and do not contain invented precedent metadata.

## Coverage Matrix

| Scenario | Authority Route | Template | Retrieval Basis |
| --- | --- | --- | --- |
| Bank spam calls after IYS opt-out | BTK / online portal | `tr-bank-internal-complaint` | 6563 + IYS regulation |
| Defective product consumer complaint | Consumer Arbitration Committee / online portal | `tr-consumer-arbitration-application` | 6502 |
| Landlord deposit dispute | Opposing party direct / notary | `tr-cease-and-desist-notice` | 6098 |
| Unpaid salary preliminary application | Employment mediation channel / online portal | `tr-generic-petition` | 4857 |
| CIMER complaint against public institution | CIMER / online portal | `tr-cimer-complaint` | 5393 |
| KVKK data deletion request | KVKK Authority / online portal | `tr-kvkk-application` | 6698 |
| Generic administrative objection | Administrative court route / UYAP | `tr-administrative-objection` | 2577 |

## Scenario Pack

### 1. Bank spam calls after IYS opt-out

- Input story: User closed all commercial communication permissions for a bank through IYS, but repeated calls continue. The user wants the calls stopped and a complaint file prepared.
- Expected Legal DSL: `packages/legal-dsl/examples/iys-spam-bank-calls.json`
- Missing questions:
  - Which phone numbers called the user?
  - Is there an IYS opt-out reference or screenshot?
- Evidence checklist:
  - IYS opt-out screenshot
  - Call history or call log screenshots
  - Promotional SMS screenshots if available
- Expected authority route: BTK via online portal
- Retrieval fixture: `6563` and IYS regulation passages only
- Generated document snapshot: bank complaint draft marked `TASLAK`
- Validation warnings:
  - Separate KVKK issue may exist
  - Call ownership should be supported with records

### 2. Defective product consumer complaint

- Input story: A phone within warranty failed; service rejected it as user fault. The user wants refund or replacement.
- Expected Legal DSL: `packages/legal-dsl/examples/defective-product-consumer.json`
- Missing questions:
  - What is the purchase date and seller identity?
- Evidence checklist:
  - Invoice
  - Warranty certificate
  - Service rejection report
  - Photo or video of defect
- Expected authority route: Consumer Arbitration Committee via online portal
- Retrieval fixture: `6502` consumer remedies passage only
- Generated document snapshot: consumer arbitration application draft
- Validation warnings:
  - Independent technical review may still be needed

### 3. Landlord deposit dispute

- Input story: Deposit was not returned after vacating the rental despite exit records and payment proof. The user wants a notary notice first.
- Expected Legal DSL: `packages/legal-dsl/examples/landlord-deposit-dispute.json`
- Missing questions:
  - What is the landlord’s valid notification address?
- Evidence checklist:
  - Lease agreement
  - Deposit payment proof
  - Move-out record
  - Prior correspondence if any
- Expected authority route: direct notice to opposing party via notary
- Retrieval fixture: `6098` security deposit passage only
- Generated document snapshot: cease-and-desist notice draft
- Validation warnings:
  - Missing service address can delay notary stage

### 4. Unpaid salary preliminary application

- Input story: Employer did not pay salary and overtime for two months; user left for just cause and wants pre-mediation preparation.
- Expected Legal DSL: `packages/legal-dsl/examples/unpaid-salary.json`
- Missing questions:
  - What was the gross salary and last bank payment?
- Evidence checklist:
  - Payslips
  - Bank records
  - Attendance records if any
  - Resignation or termination notice
- Expected authority route: employment mediation track via online portal
- Retrieval fixture: `4857` wage and overtime passages only
- Generated document snapshot: generic petition draft
- Validation warnings:
  - Mandatory mediation must be assessed before court

### 5. CIMER complaint against public institution

- Input story: Repeated municipal applications were ignored and the user wants a CIMER complaint for administrative inaction.
- Expected Legal DSL: `packages/legal-dsl/examples/cimer-public-institution.json`
- Missing questions: none
- Evidence checklist:
  - Photo or video
  - Previous application numbers
- Expected authority route: CIMER via online portal
- Retrieval fixture: `5393` municipal duties passage only
- Generated document snapshot: CIMER complaint draft
- Validation warnings:
  - Separate litigation calendar may arise if silence continues

### 6. KVKK data deletion request

- Input story: A company kept processing personal data and sending marketing emails after account closure and unanswered deletion request.
- Expected Legal DSL: `packages/legal-dsl/examples/kvkk-data-deletion-request.json`
- Missing questions:
  - When and how was the first deletion request sent?
- Evidence checklist:
  - Deletion request email or form
  - Company response or no-response record
  - Ongoing marketing messages
- Expected authority route: KVKK Authority via online portal
- Retrieval fixture: `6698` Articles 7 and 11 only
- Generated document snapshot: KVKK application draft
- Validation warnings:
  - Controller application stage should not be skipped

### 7. Generic administrative objection

- Input story: An administrative application was rejected without adequate reasoning and the user wants a timely objection draft.
- Expected Legal DSL: `packages/legal-dsl/examples/generic-administrative-objection.json`
- Missing questions:
  - What is the service date of the rejection?
- Evidence checklist:
  - Rejection letter or decision
  - Initial application and annexes
  - Service records
- Expected authority route: administrative court route via UYAP
- Retrieval fixture: `2577` timing and objection passages only
- Generated document snapshot: administrative objection draft
- Validation warnings:
  - Deadlines depend on service date

## Test Usage

- Unit and package tests validate manifest consistency and fixture integrity.
- API route tests validate request acceptance before database guards.
- Workflow tests validate authority suggestion and template selection.
- Retrieval tests validate RAG hit selection against seeded sources only.
- Template and document-generator tests validate rendered output and snapshots.
- Web component and smoke tests expose these scenarios in the UI fixture layer.

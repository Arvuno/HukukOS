---
title: Precedent Analyst (İçtihat Analizi)
audience: product, engineering, lawyer users
status: shipped (v1)
date: 2026-06-07
---

# Precedent Analyst (İçtihat Analizi)

The İçtihat tab is the lawyer-only phase of the matter workspace that
turns raw Yargıtay retrieval into a defensible, lawyer-driven
precedent analysis workflow.

## What it does

- **Search** Yargıtay decisions by query, chamber, and date range.
- **Analyze** a matter's facts against the top precedents and surface:
  matched facts, differences, relevance score (composite + overlap),
  and per-precedent caution flags.
- **Explain** each precedent with a cautious narrative (max 500 chars,
  no "kesin uygulanır"-style phrases, validated at runtime).
- **Group** precedents by chamber (Yargıtay dairesi) and topic for
  faster visual scanning.
- **Generate** a structured 6-section legal research memo from the
  precedents the lawyer has attached to the matter.
- **Attach** selected precedents to the matter with an optional note.
- **Mark** each precedent as useful / not useful with an optional note.

## Why a separate tab

The retrieval tab treats statutes and precedents identically. Lawyers
think about precedents differently (decision number, chamber, matching
case facts), so precedent work warrants its own surface.

## Anti-overstatement

The narrativeExplanation field is governed by both the LLM prompt and
a runtime `validateNarrative()` post-processor. Forbidden phrases
("kesin uygulanır", "emsal teşkil eder", etc.) cause the run to fail
with code `NARRATIVE_OVERREACH`. Structured fields (matchedFacts,
relevanceScore, cautionFlags) survive even if the narrative fails.

## Empty-result copy

If no Yargıtay decision matches the matter, the panel shows:
"Bu iş için doğrudan bir Yargıtay kararı bulunamadı. Daha geniş bir
sorgu deneyin veya filtreleri gevşetin." — never a global "no
precedents exist" claim.

## Out of scope (v1)

- Danıştay, AYM, İstinaf, AYİM
- Memo export to DOCX
- Bulk attach
- Re-ranking based on feedback (we store it but don't yet feed it back)

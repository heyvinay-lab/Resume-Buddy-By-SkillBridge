# Engineering review

Paths are relative to src. T denotes features/tailoring/services, A denotes lib/ai, R denotes lib/resume and C denotes components.

## What the pilot measures

The strongest explanation for the completed zero-edit bundle is the mismatch between broad generation and narrow admissible facts. Short source statements left room for plausible elaborations. Whole-response rewriting supplied details without evidence. Grounding then correctly refused them. A corrective attempt changed provider after an availability error, with the same factual gap. Three raw responses from two cases cannot establish provider quality or a population error rate. The matcher misses are a separate signal. They do not establish the cause of R1.

## Current root pipeline

1. T/tailoringEngine.ts builds itemPool from merged profile and base content, filtering hidden sections, invisible rows and exclusions. A/prompts.ts sends strategy and job context alongside candidate_evidence and a second ledger representation. Contact fields are omitted explicitly from the candidate object, but embedded identifiers in summaries, bullets, hints and follow-ups require independent filtering. No actual disclosure was established.
2. A/proposals.ts treats a complete statement as verifiedFacts and attaches generic unverified categories. Exact source identity is useful. It does not identify which clause supports a proposed action, quantity or audience. Prefer a single redacted edit target with relevant requirement IDs and protected facts, keeping originals server-side. Job requirements never supply candidate facts.
3. The prompt now asks for independent edits with exact original text, one evidence ID and rationale. A/provider.ts tries Gemini then Groq on thrown errors when configured. A parsed empty or rejected batch ends generation. Malformed provider responses and factual rejections need separate counters. A fallback cannot verify a claim.
4. proposalSchema bounds the array to 40 unknown entries. reviewChanges validates individual fields, source, section, original, duplicates and IDs. This supports partial acceptance. The fallback cast when changes is absent bypasses review in legacy mocks, even though production schema parsing normally prevents it. tests/tailoring-matrix-25.test.ts still supplies whole-response fixtures.
5. Normalized text must match after a few substitutions and the proposal must be shorter. Safe reordering can fail, while case folding can obscure protected terms. Uncertain words trigger a small regex. A/verify-tailoring.ts then applies factual checks and grounding with preserveEntries for reviewed output. Trace both decisions through final application before changing any rule. Never relax unsupported-claim rejection to raise yield.
6. Skill optimization and structural changes feed evaluateMeaningfulChanges alongside summary and bullets. Attribute deterministic improvements separately. T/questionEngine.ts selects unverified and mandatory partial matches. Transferable gaps and proposal needs_confirmation have no equivalent direct path here. Request facts only for material unresolved gaps and require explicit confirmation.
7. T/skillRelations.ts expands recognized groups and durations, falling back to an unsplit requirement when parsing fails. T/evidenceMatcher.ts can force mismatch on critical experience gaps and can promote a direct hit under broad conditions. It emits legacy strategy plus a separate assessment mapping unknown to insufficient_information. Keep job relevance, satisfaction of minimums and missing evidence independently explainable. Historical adjacent-tool failures need replay against these newer rules.

## Responsibility boundaries

| Module | Current coupling and smallest safe seam |
|---|---|
| R/analysis-engine.ts | Fingerprints, visibility, document health, ATS, quality, synthetic evidence, persistence and card fallback share one file. Extract snapshot validity and score presentation first. Compare synthetic evidence with the tailoring input on identical visible facts |
| C/resumes/ResumeDashboard.tsx | Converts full rows, previews, sorts, prefetches, updates caches, manages publication and prints. Share the row projection with useResumeDraft and API summary fixtures. Reuse computed card metrics in sorting |
| R/auto-fit.ts | DOM reads, CSS writes, manual tokens, fit search and status live together. Inject measurement into the solver and test fixed dimensions without changing typography |
| T/evidenceMatcher.ts | Token matching, domain heuristics, strategy and eligibility share policy. Separate per-requirement evidence from aggregation and preserve public reason codes |
| C/resumes/ResumeStudio.tsx | Draft recovery, gestures, pagination, preview readiness and PDF export run in one controller. Extract print readiness with cleanup before moving gestures |
| C/templates/PortfolioClassicTemplate.tsx | Per-section visibility overlaps analysis and export selection. Characterize ordered visible IDs before sharing a pure selector. Keep markup and print geometry intact |
| C/onboarding/OnboardingStudio.tsx | Existing draft, progress and preview hooks coexist with profile loading, AI assist and navigation. Isolate cancellable profile loading keyed by UID. Preserve draft lifecycle |
| C/resumes/AtsScorePanel.tsx | Resolves live analysis and presents local badge thresholds. Share metric identity and freshness with dashboard, keep panel explanations and unsaved preview state local |

See [assignments](ANTIGRAVITY_TASKS.md) for bounded work. These seams are maintenance recommendations. No rewrite is required.

# Canonical source and test provenance

Reviewed working tree based on f4fdbb2 with uncommitted edits. HEAD alone cannot reproduce it.

| Entry | Source | Evidence |
|---|---|---|
| localhost 3000 | root src/app | Observed root Next dev process, package.json dev script |
| localhost 3100 | qa/phase3/.app/src/app | Explicit Next dev directory in qa/phase3/start.sh and process command |
| Root production build | root src/app | package.json next build and next start from repository root. Hosted project root and deployed revision unverified |
| Phase 3 Vitest | root src | qa/phase3/vitest.config.mts inherits qa/vitest.qa.config.mts alias. Root Vitest has its own src alias |
| Phase 3 browser/API | copied app | qa/phase3/integration.mjs targets 3100 and supplies approved_content. This exercises persistence without live generation |

The launcher isolated a second Next dev instance from the occupied root dev lock. It writes an ignore rule and recursively copies src, package.json, next.config.ts, postcss.config.mjs and tsconfig.json. The copy is intentional, generated and now stale. An overlay can retain deleted paths and cannot follow subsequent edits.

Recursive SHA-256 by relative path found 302 root files and 299 copied files. Of 299 shared paths, 273 matched and 26 differed. Only root had components/home/HomeTailoringHeading.tsx, lib/ai/concise-assist.ts and lib/ai/proposals.ts. No copy-exclusive paths.

| File under src | Root SHA-256 prefix | Copy prefix |
|---|---|---|
| features/tailoring/services/tailoringEngine.ts | 08a46999d94e | f6a2e9167ba4 |
| lib/ai/prompts.ts | 7521c2e234fd | 52a50eb56ba3 |
| lib/ai/verify-tailoring.ts | 9ab3eb0ce027 | 2d2ca32fc114 |
| lib/ai/grounding.ts | f5a814da5834 | 1078928db17a |

Targeted diffs show whole-response generation plus corrective retry in the copy, independent ledger proposals in root, and root preserveEntries support where the copy always applies section caps. Other differences include resume and assist routes, navigation, home CSS, preview controls and Studio. No important QA-only correction identified in reviewed diffs. File counts alone cannot exclude unique behavior in shared paths.

Use root as the sole edit target. Prefer an isolated root run when available. Otherwise create a fresh run directory and prove parity before launch and after testing per SRC-01. Never merge the snapshot back. Historical runs lack a complete launch manifest, so today's comparison cannot date each divergence.

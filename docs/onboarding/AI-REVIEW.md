# Onboarding AI Review Workflow (`docs/onboarding/AI-REVIEW.md`)

## Design Goals
Keep guided form layouts visually stable and scannable while offering honest, user-approved AI writing improvements.

## Architecture (`AIReviewDialog.tsx` + `src/features/onboarding/services/textDiff.ts`)
1. **Dedicated Modal / Sheet:** Triggering `Improve with AI` opens `AIReviewDialog` (`role="dialog" aria-modal="true"`) on desktop and a clean fullscreen sheet on `<640px` mobile without injecting inline multi-pane blocks into the form flow.
2. **Writing Objectives (`OnboardingWritingObjectiveSchema`):** Supported focuses are `improve_clarity`, `make_concise`, `fix_grammar`, `stronger_verbs`, and `make_professional`, validated end-to-end on `/api/onboarding/assist`.
3. **Word-Level Diff (`computeWordDiff`):** Safely tokenizes words and whitespace using LCS diffing into `<del>` (`Removed text`) and `<ins>` (`Added wording`) nodes in the `"Compare changes"` tab (zero raw `innerHTML` injection). Project AI requests pass ONLY the user's prose notes as `text` (routing project title/tech stack via `skills`), preventing metadata labels from polluting diff comparisons.
4. **Honest Unchanged Detection (`areTextsEffectivelyEqual`):** If whitespace-normalized output matches original text (or API returns `unchanged: true`), `AIReviewDialog` displays `"Your wording is already clear. No changes suggested."` cleanly.
5. **Safety, Cancellation & Undo:**
   - Focus returns cleanly to the originating `Improve with AI` button upon close (`restoreFocusToOrigin`).
   - `Cancel` aborts the in-flight `AbortController` signal and ignores late responses via monotonic `aiRequestSeqRef`.
   - Service errors (`503`) show `Try again` recovery without overwriting draft fields.
   - Accepting changes records an undo snapshot (`Updated <target>. [Undo]`).

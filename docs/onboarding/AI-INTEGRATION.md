# V1 Onboarding AI Integration & Safety

## 1. Design Principles
- **Strictly Optional:** Onboarding completes end-to-end with zero AI calls when users edit manually or when AI providers are disabled/unavailable (`502`/`503` leaves all user inputs intact).
- **Explicit Approval Flow:** AI suggestions appear in `<AISuggestionReview>` with side-by-side `Original` vs `Suggested` (editable textarea), `Accept Suggestion`, `Regenerate`, `Keep Original`, and `Undo`.
- **No Auto-Run on Keystroke:** AI only runs when explicitly triggered via `Draft Summary`, `Improve Wording`, or `Turn Notes Into Clean Bullets`.

## 2. PII Stripping & Grounding Guards
Implemented in `src/features/onboarding/services/onboardingAI.ts` and `src/app/api/onboarding/assist/route.ts`:
- `stripPiiForOnboardingAI` scrubs email addresses and phone numbers and bounds text size before constructing model prompts.
- `verifyOnboardingAiSuggestion` rejects ungrounded numeric tokens/percentages and unverified seniority inflation (`"years of experience"`, `"fortune 500"`, `"single-handedly"`, etc.) absent from user notes.
- Client requests use `AbortController` + monotonic request sequence tokens in `OnboardingStudio.tsx` so stale slow responses never overwrite newer requests.

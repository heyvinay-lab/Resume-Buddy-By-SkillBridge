# V1 Onboarding Verification & Testing

## 1. Automated Unit & Integration Suites (`Vitest`)
- `tests/v1-onboarding-unit.test.ts`: Tests local dictionaries, alias normalization (`JS` → `JavaScript`, distinct `Java` vs `JavaScript` and `C` vs `C++` vs `C#`), duplicate prevention, adaptive stage ordering, education scale bounds & date validation, truthful target role handling without fabricated experience, singular/plural summary grammar, Career Profile merge diff calculations, PII stripping, metric hallucination rejection, and Zod API schemas.
- `tests/v1-onboarding-integration.test.ts`: Tests SSR markup and conditional UI (`MethodSelection`, `GuidedForm`, beginner reflection panel, `AISuggestionReview`, `DraftRecoveryBanner`, `OnboardingPreviewBeat`), `GET /api/onboarding?summary=1`, `POST /api/onboarding` idempotency (`request_id`) and independent mode (`save_to_profile: false`), plus `/api/onboarding/assist` PII stripping & `422` hallucination rejection.
- `tests/onboarding-auth-flow.test.ts` & `tests/audit-defensive-repairs.test.ts`: Enforce Google/Email-only entry, relative `?next=` redirect validation, and `OnboardingHeader`/`OnboardingStoryBeat` zero-guest guarantees.

## 2. Browser End-to-End & Responsive Visual Verification (`Playwright`)
- `tests/e2e/v1-onboarding.spec.ts` (run against `next start -p 3102` using synthetic Firebase JWT & deterministic API route interception so zero production DB rows are mutated):
  1. Student with zero resume/work experience flow: Welcome -> Method Selection (`Use Career Profile` hidden) -> Guided Sections (`About You`, `Education` scale guard, `Projects & No Experience` coexistence, `Skills` alias/distinct rules, zero background `/api/` requests) -> AI bullet suggestion (`Accept`, `Undo`, re-accept) -> Mobile fullscreen A4 preview modal -> Review counts -> `Create My Resume` -> `/resumes/[id]` with zero console/page errors.
  2. IndexedDB draft recovery across `page.reload()` (`Resume Draft` preserves entered state).
  3. Experienced user conditional `Use Career Profile`, paste import transition straight to Guided Form, and graceful AI `503` manual fallback without data loss.
  4. Zero horizontal overflow (`scrollWidth <= innerWidth`) across 11 viewports (`320px` to `1920px`) in Light and Dark themes.
- Visual screenshots inspected under `docs/onboarding-review/*.png`.

## 3. Scope Boundaries Not Verified Live in E2E
- Live external LLM calls (`GEMINI_API_KEY`/`GROQ_API_KEY`) and live Supabase production DB writes were intentionally mocked/isolated in unit & Playwright runs to avoid mutating user production data; `POST /api/onboarding` and `POST /api/onboarding/assist` route logic and SQL integration boundaries were covered via Vitest route-handler tests and Next.js production build.

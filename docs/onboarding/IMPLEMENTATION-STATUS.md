# V1 Onboarding Implementation Status

| Component / Module | Path | Status | Verified By |
|---|---|---|---|
| Local dictionaries (`stages`, `roles`, `institutions`, `skills`, `sectionRules`) | `src/features/onboarding/data/*.ts` | Implemented | Vitest unit + Playwright |
| Canonical schema & state types | `src/features/onboarding/schemas/onboardingSchema.ts` | Implemented | `tsc --noEmit` + Vitest |
| Validation, mapping, merge plan, AI grounding, IndexedDB | `src/features/onboarding/services/*.ts` | Implemented | Vitest unit + integration + Playwright |
| Local draft, progress & deferred preview hooks | `src/features/onboarding/hooks/*.ts` | Implemented | ESLint React 19 + `tsc` + Playwright |
| Auth sign-out IndexedDB wipe | `src/components/auth/AuthProvider.tsx` | Updated | `tsc` + ESLint + Vitest |
| Consolidated onboarding API (`summary=1`, `request_id`, `save_to_profile`) | `src/app/api/onboarding/route.ts` | Updated | Vitest integration + `next build` |
| Grounded onboarding AI endpoint (`/api/onboarding/assist`) | `src/app/api/onboarding/assist/route.ts` | Implemented | Vitest integration + `next build` |
| Header (`Welcome — Your Details — Review`) & responsive `HeaderFrame` | `src/components/onboarding/OnboardingHeader.tsx`, `src/components/navigation/HeaderFrame.tsx` | Updated | Screenshot audit + Vitest + Playwright |
| Screen 1 (`Welcome`), Method Picker, Guided Form, 5 Section Editors, AI Review, Draft Banner, Review & Studio | `src/components/onboarding/*` | Implemented | `tsc` + ESLint + `next build` + Playwright + screenshots |

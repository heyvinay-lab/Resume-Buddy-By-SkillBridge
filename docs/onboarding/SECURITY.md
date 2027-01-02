# V1 Onboarding Security & Privacy Controls

## 1. Strict Authentication (Zero Guest Mode)
- Unauthenticated visitors on `/onboarding` redirect immediately to `/sign-in?next=%2Fonboarding` (`src/components/onboarding/OnboardingStudio.tsx`, `src/lib/auth/verify.ts` rejecting anonymous sign-in tokens).
- Only Google Sign-In and Email/Password authentication exist.

## 2. Authorization & Input Hardening
- Every onboarding endpoint calls `verifyAuthenticatedRequest(request)` and scopes queries/writes strictly to `authUser.uid`.
- All payloads are validated with strict Zod schemas (`OnboardingSubmitSchema`, `OnboardingAssistRequestSchema`), bounded string lengths, and safe URL filtering (`normalizeImportedUrl` rejecting `javascript:`/`data:`/`file:` schemes).
- `POST /api/onboarding/assist` enforces AI quota limits (`enforceQuota(request, "ai", authUser)`) and strips email/phone PII before external LLM calls.

## 3. Local Draft & Data Ownership Isolation
- IndexedDB drafts (`rb_onboarding_drafts_v1`) are isolated per `uid` and wiped by `AuthProvider.tsx` on logout or account switch; `localStorage` is never used for full drafts or secrets.
- `save_to_profile: false` lets users generate an independent resume without mutating their saved Career Profile.

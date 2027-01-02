# V1 Onboarding API Contracts

## 1. `GET /api/onboarding`
- **Auth:** Required Firebase JWT via `verifyAuthenticatedRequest(request)`.
- **Query Mode (`?summary=1`):** Runs parallel `head: true` count queries on `public.master_bank_items` and `public.tailored_resumes`, returning `{ status: "ok", needs_onboarding, completed, dismissed, resume_count, item_count, has_usable_profile, profile, items: [] }`.
- **Full Mode (default):** Returns full `master_bank_items` rows alongside `profile` for existing callers.
- **Cache Header:** `Cache-Control: private, no-store`.

## 2. `PATCH /api/onboarding`
- **Payload:** `{ action: "dismiss" }` (strict Zod validated).
- **Behavior:** Sets `onboarding_dismissed_at` on `public.profiles` cleanly so skipped users stay in `/dashboard`.

## 3. `POST /api/onboarding`
- **Payload (`OnboardingSubmitSchema`):** `{ request_id?, save_to_profile?, resume_kind?, resume_title?, profile, items, template_id? }`.
- **Idempotency:** Checks `public.tailored_resumes` for `(user_id, client_request_id)` before writing and handles `23505` unique conflict gracefully, returning `{ duplicate: true, base_resume }` with status `200`.
- **Data Ownership:** When `save_to_profile === false`, skips `persistMasterBankEntries` and inserts an independent `"manual"` resume directly; when `save_to_profile !== false`, merges items via `save_career_entries` RPC and creates either `"base"` (first resume) or `"manual"` resume cleanly.

## 4. `POST /api/onboarding/assist`
- **Payload (`OnboardingAssistRequestSchema`):** `{ mode: "improve_writing" | "suggest_summary" | "project_bullets", text, target_role, career_stage, skills }`.
- **Validation & Safety:** Authenticated + quota-checked (`enforceQuota(request, "ai", authUser)`), PII stripped via `stripPiiForOnboardingAI`, structured JSON via Gemini/Groq, validated by `OnboardingAssistResponseSchema` + `verifyOnboardingAiSuggestion` (returns `422` if ungrounded, `502`/`503` cleanly on provider unavailability).

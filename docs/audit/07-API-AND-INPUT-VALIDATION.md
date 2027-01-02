# 07 — API & Input Validation Audit

## Request Parsing & Validation Summary
- `parseJsonBody` (`src/lib/api/helpers.ts`) enforces strict `1 MiB` default streaming limits and UTF-8 `fatal: true` decoding.
- `parseUuidParam` (`UuidSchema`) validates `[id]` path segments before any DB query (`400` on invalid UUIDs).
- `ZodError` issues map cleanly to HTTP `400` with `{ path, message }` without echoing internal stack traces.
- Strict Zod schemas (`ProfileUpdateSchema`, `ResumePatchSchema`, `PublicationCommandSchema`, `PublicationSettingsSchema`, `ResumeLayoutSchema`, `OnboardingPatchSchema`) reject unexpected keys with `.strict()`.

## Issues Identified
1. **AUD-SEC-001 (P1):** Retired-account DB trigger `P0001` in `src/lib/supabase/server.ts:104` produces HTTP `503` instead of `401`.
2. **AUD-SEC-002 (P1):** `GET / DELETE /api/account` (`src/app/api/account/route.ts:16, 21-33, 88`) swallows `FirebaseAdminConfigError` into `401` and keeps an active `isAnonymous: true` `200` branch on `GET`.
3. **AUD-DATA-002 (P2):** Several authenticated responses omit `Cache-Control: private, no-store`:
   - `src/app/api/resumes/route.ts:254` (idempotent replay)
   - `src/app/api/resumes/[id]/route.ts:212` (`DELETE`)
   - `src/app/api/resumes/[id]/assist/route.ts:138, 148` (`POST`)
   - `src/app/api/master-bank/route.ts:144, 216` (`PATCH reorder`, `DELETE`)
   - `src/app/api/validate-pdf/route.ts:70` (`POST`)
   - `src/app/api/account/route.ts:101` (`DELETE`)
4. **AUD-AI-001 (P2):** `TailorRequestSchema.job_url` (`src/lib/ai/schemas.ts:454`) accepts non-HTTP protocols allowed by JS `URL`.

# 14 — Error Handling & Recovery Audit

- **Client API Helper (`src/lib/api/client.ts`):** Retries `401` once with `getFirebaseIdToken(true)` forced refresh before raising typed `ApiClientError(status, message, details)`.
- **Offline & Conflict Recovery:** `useResumeDraft` persists edits locally in IndexedDB during offline periods (`status = "offline"`), flushes automatically on `online` / `visibilitychange`, detects concurrent saves via `409 Conflict` + `BroadcastChannel`, and recovers cleanly via `applyDraftReload`. (`useCareerProfile` had overlapping slow-save loss fixed under `AUD-DATA-001`).
- **Spacing Fallback:** `withSpacingModeFallback` gracefully retries if older Supabase schemas lack `spacing_mode='auto'`.
- **Degraded AI & DB States:** `generateStructuredJson` fails over Gemini -> Groq cleanly and logs summarized provider messages without exposing secrets; `/r/[slug]` cleanly distinguishes `not_found` (`404`) from `rate_limited` / `unavailable`.

## Defect Summary
- `AUD-SEC-001`: Retired account trigger `P0001` returned HTTP `503 Server integration is not configured yet.` instead of clear `401` Auth error.
- `AUD-SEC-002`: `/api/account` `.catch(() => null)` swallowed `FirebaseAdminConfigError` into `401` instead of `503`.
- `AUD-AI-001`: `OnboardingStudio` Beat 2 extraction blanked existing phone/URLs/summary if the imported document omitted those fields.

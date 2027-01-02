# Database, API, Caching & Network Budget Strategy

## 1. Database & Schema Reuse (Zero Production Migrations Needed)
Reuses existing PostgreSQL tables and RLS-protected RPCs:
- `public.profiles` (`full_name`, contact fields, `summary`, `languages`, `social_links`, `onboarding_completed_at`, `onboarding_dismissed_at`)
- `public.master_bank_items` (`save_career_entries` RPC in `007`/`008` deduplicates identical career items via `is not distinct from`)
- `public.tailored_resumes` (`client_request_id` unique column idempotently prevents duplicate resume rows on double-clicks or network retries!)

## 2. Endpoint Contracts
1. `GET /api/onboarding?summary=1` (lightweight metadata read):
   - Executes `head: true` exact count on `master_bank_items` and `tailored_resumes` + slim profile contact summary instead of transferring full item rows when showing Welcome / Method Selection. Full `master_bank_items` fetch runs only when the user picks **Use Career Profile** or cache misses require it.
2. `POST /api/onboarding` (consolidated idempotent commit):
   - Validates `request_id` (UUID), `save_to_profile` (`boolean`, default `true`), `resume_kind` (`"base" | "manual"`), `resume_title`, `profile`, `items`, `template_id`.
   - First checks `tailored_resumes` for `(user_id, client_request_id)` to short-circuit retries cleanly with `200` and zero duplicate writes.
   - When `save_to_profile === true`, merges approved entries atomically via `save_career_entries` and creates the base/manual resume + updates `onboarding_completed_at`.
   - When `save_to_profile === false`, creates only the independent manual resume with `client_request_id`, leaving existing Career Profile untouched!
3. `POST /api/onboarding/assist` (explicit AI assistant endpoint):
   - Authenticated + rate-limited (`enforceQuota(request, "ai", user)`), validates compact PII-stripped JSON input, uses Gemini + Groq structured JSON output, enforces grounding (`supportedWording` + no new numerals/dates/employers), and never auto-saves.

## 3. Target Request Budget During Guided Flow
- Welcome / Method Selection: `0` app requests after initial `GET /api/onboarding?summary=1` (or `0` if warm in React Query cache).
- Typing in About You / Education / Projects / Experience: `0` HTTP requests, `0` DB writes.
- Searching target roles, institutions, or skills: `0` HTTP requests (local TypeScript dictionaries).
- Live A4 Preview & Zoom: `0` HTTP requests (`<ResumeRenderer>` + `useDeferredValue`).
- AI Improve / Summary / Bullets: `1` explicit request only on user click (`~1–3` total when optionally used).
- Final Commit: `1` consolidated idempotent `POST /api/onboarding`.

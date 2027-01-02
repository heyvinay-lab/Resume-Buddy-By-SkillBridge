# Resume Buddy 2.0 by SkillBridge — Performance & Caching Architecture

## 1. Zero-Budget Architecture Overview

Resume Buddy runs on **Vercel Hobby + Supabase Free Tier + Firebase Auth** with no paid cache, queue, or image CDN tiers. Performance comes from eliminating redundant work across four layers:

1. **Root-scoped TanStack Query cache** deduplicating concurrent/StrictMode mounts and avoiding refetches on warm client transitions.
2. **PostgreSQL JSON-path projection (`?view=summary`) & slim auth checks (`includeProfile: false`)** slashing list payloads and row reads on hot API paths.
3. **Pure-CSS Memoized Dashboard Thumbnails (`LightweightResumeThumbnail`)** replacing per-card `ResizeObserver` and 10-pass A4 typography solvers.
4. **IndexedDB (`rb_workspace_drafts_v1`) + Hash-Deduplicated Autosave** protecting unsaved edits offline without burning database writes on no-op keystrokes.

---

## 2. Centralized Client Query Architecture

Configured in `src/lib/query/query-keys.ts`, `src/lib/query/query-client.ts`, `src/components/providers/QueryProvider.tsx`, and `src/components/providers/AppProviders.tsx` (mounted at the root `src/app/layout.tsx`).

### 2.1 User-Scoped Query Keys (`queryKeys`)

| Key Factory | Tuple Structure | Consumer(s) |
|---|---|---|
| `queryKeys.profile(uid)` | `["user", uid, "profile"]` | Profile identity consumers |
| `queryKeys.careerProfile(uid)` | `["user", uid, "career-profile"]` | `useCareerProfile`, `TailorWorkspace`, `OnboardingStudio` |
| `queryKeys.resumes(uid)` | `["user", uid, "resumes"]` | `ResumeDashboard` (`?view=summary` list) |
| `queryKeys.resumesFull(uid)` | `["user", uid, "resumes", "full"]` | Optional full list cache key |
| `queryKeys.resume(uid, resumeId)` | `["user", uid, "resume", resumeId]` | `ResumeStudio`, `useResumeDraft`, lazy card PDF/editor hydration |
| `queryKeys.publishedLinks(uid, resumeId?)` | `["user", uid, "published-links", resumeId]` | `PublicationPanel`, `ManageSharingDialog` |
| `queryKeys.settings(uid)` | `["user", uid, "settings"]` | `AccountSettingsWorkspace` (`/api/account`) |
| `queryKeys.onboarding(uid)` | `["user", uid, "onboarding"]` | `ResumeDashboard`, `OnboardingStudio` |
| `queryKeys.templates(templateVersion)` | `["templates", templateVersion]` | Template metadata lookups |

### 2.2 Defaults, Retry Guard & Invalidation Rules

- **Defaults (`createAppQueryClient`):** `staleTime = 60_000` (1 min), `gcTime = 900_000` (15 min), `refetchOnWindowFocus = false`, `refetchOnReconnect = true`, `mutations.retry = false`. `TailorWorkspace` uses a 2-minute `staleTime` for career profile & resume dropdowns; `AccountSettingsWorkspace` uses 2 minutes for `/api/account`.
- **Retry Prevention (`shouldRetryQuery`):** Retries at most 2 times with exponential backoff `min(1000 * 2^attemptIndex, 8000)` **only** for transient network/`5xx` failures; immediately aborts retries on `AbortError` and HTTP `400, 401, 403, 404, 409, 413, 415, 422, 429`.
- **Targeted Cache Sync:**
  - Creating a resume (`StartWorkspace`, `TailorWorkspace`, or duplicating on Dashboard) writes `{ status: "ok", resume }` into `queryKeys.resume(uid, id)` and invalidates/updates `queryKeys.resumes(uid)`.
  - `useResumeDraft` updates `queryKeys.resume(uid, id)` and patches the matching summary entry (`title`, `updated_at`, `revision`, `template_id`, `spacing_mode`, `preview_snippet`) inside `queryKeys.resumes(uid)` without triggering a list refetch.
  - Deleting a resume removes `queryKeys.resume(uid, id)` & `queryKeys.publishedLinks(uid, id)` and updates `queryKeys.resumes(uid)`.
  - Importing or completing onboarding invalidates `queryKeys.careerProfile(uid)`, `queryKeys.resumes(uid)`, and `queryKeys.onboarding(uid)`.

---

## 3. Auth Lifecycle, Cache Isolation & Privacy Boundaries

- **Single Root Listener:** Moving `AuthProvider` into `AppProviders` inside `src/app/layout.tsx` prevents tearing down and recreating Firebase `onAuthStateChanged` subscriptions when navigating across `/preview`, `/help`, `/settings`, `/dashboard`, `/profile`, and `/resumes/[id]`.
- **Account Switch & Logout Wipe (`wipeUserSessionState`):** Whenever `logout()` runs or Firebase transitions `prevUid -> nextUid` (when `prevUid !== nextUid`), `AuthProvider`:
  1. Awaits `queryClient.cancelQueries()` and calls `queryClient.clear()` so in-flight responses never hydrate a different user's state.
  2. Clears IndexedDB local drafts (`clearUserLocalDrafts(oldUid)` on UID switch/logout, or `clearAllLocalDrafts()` when old UID is unknown).
  3. Clears sensitive UI navigation hints (`SETTINGS_RETURN_STORAGE_KEY` in `sessionStorage`).
- **UID Guards at Read Time:** `ResumeStudio` verifies `resume.id === id && resume.user_id === uid`, `ResumeDashboard` filters `.filter((item) => item.user_id === uid)`, and `readLocalResumeDraft` rejects any IndexedDB record unless `result.uid === uid && result.resumeId === resumeId`.
- **Token & Header Hygiene:** Firebase ID tokens, service-role keys, and AI provider secrets are **never** stored in TanStack Query, `localStorage`, or IndexedDB. Private API routes return `Cache-Control: private, no-store`; CDN/browser HTTP caching is restricted to static assets and public assets, leaving `/r/[slug]` server-rendered so share revocations (`published = false`) take effect immediately. Client caching never weakens server-side ownership checks.

---

## 4. Slim API Payloads, Server Auth Optimization & Lightweight Thumbnails

- **`GET /api/resumes?view=summary`:** `SUMMARY_SELECT` (`src/app/api/resumes/route.ts`) projects only metadata plus the exact Postgres JSON path fields (`contact_name`, `contact_location`, `contact_email`, `accent_color`, `summary_snippet`, `first_exp_title`, `first_exp_company`, `first_exp_bullet`, `first_proj_title`, `skill_group_tags`) needed by `buildSnippetFromRow` to build `ResumePreviewSnippet`, excluding `tailored_content`, `job_description`, `diff_items`, `analysis_source`, and `missing_skills` (`129,231 B -> 11,394 B` on 12 resumes). Publication metadata (`resume_publications`) is joined in one batched `.in("resume_id", ids).eq("published", true)` query via `loadPublishedMetaMap`.
- **On-Demand Full Hydration:** Dashboard cards fetch `GET /api/resumes/[id]` (`queryKeys.resume(uid, id)`) strictly on demand if the user opens `Print / PDF` from a card menu or enters `/resumes/[id]`.
- **Lightweight Server Profile Select (`includeProfile: false`):** `ensureUserProfile` (`src/lib/supabase/server.ts`) and `verifyAuthenticatedRequest` (`src/lib/auth/verify.ts`) accept `{ includeProfile: false }` to query `.select("id, is_guest")` instead of `SELECT *` on endpoints that only verify `uid`/`is_guest` (`GET /api/resumes`, `GET/PATCH/DELETE /api/resumes/[id]`, `GET/PUT /api/resumes/[id]/publication`, `DELETE /api/master-bank`, `POST /api/validate-pdf`).
- **Lightweight Dashboard Cards (`ResumeThumbnail.tsx`):** `LightweightResumeThumbnail` renders a memoized two-column Portfolio Classic CSS miniature (`contain: layout style paint`) without spawning per-card `ResizeObserver` loops, `QRCodeSVG`, `analyzeResume`, or 10-pass `Auto Fit` font solvers. Below-the-fold cards (`index >= 6`) additionally defer via `LazyResumePreview` (`IntersectionObserver`, `rootMargin: 240px`). Interactive landing showcase (`HomeStudioShowcase`) retains `eagerFullRender`.

---

## 5. Offline-Resilient Autosave State Machine (`useResumeDraft`)

Implemented in `src/components/resumes/useResumeDraft.ts` and `src/lib/resume/local-drafts.ts`:

```text
User Edit ─► hashDraftPayload() === savedHashRef ?
                ├─ Yes (no-op) ──────────────────────► status: "saved"
                └─ No  ─► Write IndexedDB (dirty: true, baseRevision)
                            ├─ Browser Offline ──────► status: "offline"
                            └─ Browser Online ───────► status: "local"
                                                        │
                            ┌─ 950ms debounce OR 3500ms maxWait ─┘
                            ▼
                     status: "saving" ─► PATCH /api/resumes/[id]
                        ├─ 200 OK ─► Rebase delta if newer edits exist, delete dirty IDB entry if clean,
                        │            update QueryClient cache, broadcast revision via BroadcastChannel ─► "saved"
                        ├─ 409    ─► Block overwrite ("blocked = true") ────────────────► "conflict"
                        └─ Offline / 5xx ─► Retain dirty draft in IndexedDB ───────────► "offline" / "failed"
```

- **Flush triggers:** Automatic flush on `online`, `visibilitychange === "hidden"`, and `pagehide` when `buildPayloadHash(latest.current) !== savedHashRef.current`; `beforeunload` prompts when unsaved local changes exist.
- **Recovery:** On studio mount, `readLocalResumeDraft(uid, id)` restores any dirty IndexedDB draft whose `baseRevision` matches the current server revision and schedules a sync flush.

---

## 6. Code Splitting & Bundle Hygiene

- **`ResumeStudio` (`src/components/resumes/ResumeStudio.tsx`):** Secondary tabs (`AiEditsPanel`, `AtsScorePanel`, `LayoutControlsPanel`, `PublicationPanel`) load via `next/dynamic(..., { ssr: false })` only when activated.
- **`ResumeDashboard` (`src/components/resumes/ResumeDashboard.tsx`):** `ManageSharingDialog` and print-only `LazyPrintRenderer` load on demand via `next/dynamic(..., { ssr: false })`.
- **`ResumeThumbnail` & `SampleResumePage`:** Full `LazyResumeRenderer` and `.docx` generator (`@/lib/resume/export-docx`) load dynamically only when triggered.

---

## 7. Database Indexes & Migration Notes

### Existing Indexes (`001_initial_schema.sql`)
- `master_bank_items_user_type_sort_idx` on `(user_id, item_type, sort_order)`
- `master_bank_items_tags_gin_idx` (`gin (tags)`)
- `tailored_resumes_user_updated_idx` on `(user_id, updated_at desc)`
- `applications_user_status_updated_idx`, `applications_tailored_resume_id_idx`

### Candidate Indexes (`supabase/migrations/010_performance_indexes.sql`)
- `tailored_resumes_user_kind_updated_idx` on `public.tailored_resumes (user_id, kind, updated_at desc)` — covers user-scoped dashboard/kind ordering.
- `resume_publications_published_resume_idx` on `public.resume_publications (resume_id) where published = true` — narrow partial index covering batched dashboard publication status joins.
- `resume_publications_slug_published_idx` on `public.resume_publications (slug) where published = true` — narrow partial index covering `/r/[slug]` lookups and `X-Robots-Tag` checks.

> **Migration Safety Note:** `supabase/migrations/010_performance_indexes.sql` has been written and checked into the repository; it was **not** executed against production by this task. Review and apply it explicitly in Supabase SQL Editor / CLI (`supabase db push`) when promoting to staging/production.

---

## 8. Known Tradeoffs & Future Scaling Paths

1. **Cold Route First-Visit JS Download:** Because heavy panels are split into async chunks, the first transition into `/profile` (`dashboard_to_profile_1st`) or `/settings` downloads that route's chunk once (`~1.0–1.1s` in local measurements) before subsequent navigations drop to instant in-memory transitions (`~187ms`).
2. **`/preview` Initial CLS (`0.0902`):** Within Google's `< 0.10` good threshold; caused by webfont metric readiness and fit-status measurement during first client paint of the live sample resume preview.
3. **Pagination Beyond ~100 Resumes:** `GET /api/resumes?view=summary` currently fetches all summary rows for a user cleanly (`~1 KB/resume`). If power users exceed ~200 resumes, add keyset (`updated_at, id`) cursor pagination and TanStack `useInfiniteQuery`.
4. **Rate-Limit RPC Load:** `take_request_quota` uses Supabase Postgres under the zero-budget constraint. Under sustained public traffic spikes on `/r/[slug]`, upgrading rate limiting to Vercel KV / Upstash Redis free tier can offload quota writes without database contention.

# Database Performance & Query Efficiency

## 1. Environment Constraints (Supabase Free Tier PostgreSQL)

- Remote Supabase PostgreSQL PostgREST HTTP roundtrip latency measured from this host via `GET /api/health` (`scratch/trace-spa-chunks.json`):
  - Cold request: `249.7ms`
  - Warm requests: `218.1ms`, `229.8ms`, `222.7ms`, `224.2ms`
- Because every serial PostgREST HTTP call incurs ~225ms of network latency on zero-budget infrastructure, query elimination and single-roundtrip consolidation yield the highest latency savings.

## 2. Existing & Applied Query Optimizations

1. **Embedded Single-Query Publication Status (`src/app/api/resumes/route.ts`)**:
   - `GET /api/resumes?view=summary` embeds `resume_publications(published, settings, updated_at)` inside the `tailored_resumes` PostgREST `select(...)` (`SUMMARY_SELECT_WITH_PUBLICATIONS`), avoiding a second serial roundtrip (`db_publications`) whenever PostgREST returns the related rows (`[]`, `{...}`, or `[{...}]`).
   - Preserves safe runtime fallback (`isMissingPublicationRelation` → `SUMMARY_SELECT` + `loadPublishedMetaMap`) for environments or mocks where relation metadata is absent.
2. **Parallel Auth-Layer Validation & Profile Sync (`src/lib/auth/verify.ts`)**:
   - `verifyAuthenticatedRequest()` skips pre-token `"auth"` DB quota RPCs when a valid JWT passes local cryptographic signature verification, and invokes `enforceQuota(..., "api")` only against authenticated failures (`!token` or decode error for `"auth"`) or concurrently with `ensureUserProfile()` via `Promise.all` for verified callers.
3. **Parallel Account Overview Reads (`src/app/api/account/route.ts`)**:
   - Runs `auth.getUser(uid)` and Supabase `resume_publications` count query (`head: true`) concurrently via `Promise.all`.
4. **Indexed Schema Alignment (`supabase/migrations/010_performance_indexes.sql`)**:
   - Retains `includeProfile: false` summary selection (`SUMMARY_SELECT`) omitting `tailored_content`, `job_description`, `diff_items`, and `analysis_source` on dashboard list loads.
   - No schema changes or unapproved migrations were applied against production PostgreSQL.

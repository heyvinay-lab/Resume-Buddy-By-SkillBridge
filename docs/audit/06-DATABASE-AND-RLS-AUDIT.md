# 06 — Database Schema, RLS & RPC Audit

Inspected `supabase/migrations/001_initial_schema.sql` through `010_performance_indexes.sql`.

## RLS & Privilege Hardening
- Every table (`profiles`, `master_bank_items`, `tailored_resumes`, `applications`, `health_checks`, `request_rate_limits`, `resume_publications`, `account_tombstones`) has `enable row level security` and `revoke all ... from public, anon, authenticated`.
- All 6 PostgreSQL RPCs (`take_request_quota`, `record_health_ping`, `merge_guest_data`, `erase_account_data`, `save_career_entries`, `reorder_career_entries`) set `search_path = ''`, revoke execute from `public, anon, authenticated`, and grant execute exclusively to `service_role`.
- Trigger functions (`set_updated_at`, `bump_resume_revision`, `prevent_retired_profile`) run with explicit `search_path`.

## Service-Role Ownership & Transactions
- Because `service_role` bypasses RLS by design, every query in `src/app/api/**` and `src/lib/**` must filter on `user_id`/`id === authUser.uid` — verified across all 12 API route handlers and `/r/[slug]`.
- `save_career_entries` (`008`) locks the profile row `for update`, merges `social_links` and `languages`, and deduplicates identical `master_bank_items` atomically.
- `reorder_career_entries` (`007`) verifies `matched = jsonb_array_length(p_items)` to prevent partial cross-tenant or missing-ID reorders.
- `tailored_resumes_bump_revision` (`004`) increments `revision := old.revision + 1` on every DB update, powering optimistic CAS checks (`.eq("revision", existing.revision ?? 0)`) in `PATCH /api/resumes/[id]` and `POST /api/resumes/[id]/assist`.

## Findings
- **AUD-SEC-001 (P1):** `profiles_prevent_retired` (`006:24`) raises `P0001`, which `src/lib/supabase/server.ts:104` misclassifies as `SupabaseConfigError` (`503`) rather than an `AuthError` (`401`).
- **Schema Compatibility Note:** `master-bank/route.ts` and `onboarding/route.ts` include safe column-missing fallbacks if migrations `008` (`social_links`) or `009` (`onboarding_*`) are pending in an environment. `010_performance_indexes.sql` adds non-breaking read indexes (`tailored_resumes_user_kind_updated_idx`, `resume_publications_published_resume_idx`, `resume_publications_slug_published_idx`).

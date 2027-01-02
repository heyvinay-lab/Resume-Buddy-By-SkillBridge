# 05 — Auth & Access Control Matrix

## Verification Flow (`src/lib/auth/verify.ts`, `src/lib/firebase/admin.ts`)
- Every API mutation/read route under `/api/*` (except public `/api/health`) invokes `verifyAuthenticatedRequest` (or direct `verifyFirebaseIdToken` in `/api/account`) with `checkRevoked = true` (`auth.verifyIdToken(idToken, true)`).
- Anonymous Firebase tokens (`sign_in_provider === "anonymous"`) are rejected in `AuthProvider` (`signOutFirebase()`), `verifyAuthenticatedRequest` (`401`), and `DELETE /api/account` (`401`).
- Post-auth return URLs pass strict relative allowlist validation in `resolveSignInReturn` & `resolveSettingsBackHref` (`src/lib/auth/return-path.ts`), blocking `//evil.com`, backslash escapes, control characters, and loop redirects.

## Access Matrix

| Resource / Route | Auth Check | Ownership Scope | Findings |
|---|---|---|---|
| `GET /api/health` | Optional HMAC constant-time `HEALTH_CHECK_SECRET` | System keep-alive + tombstone cleanup | Pass |
| `GET, DELETE /api/account` | Bearer token (`verifyFirebaseIdToken(..., true)`) + `auth_time <= 300s` on DELETE | `decoded.uid` | **AUD-SEC-002:** swallows `FirebaseAdminConfigError` -> `401`; `GET` still returns `isAnonymous: true` `200`; `DELETE` lacks `no-store` |
| `GET, PATCH, POST /api/onboarding` | `verifyAuthenticatedRequest` | `authUser.uid` | **AUD-SEC-001:** retired UID hits `P0001` -> `503` instead of `401` |
| `GET, POST, PATCH, DELETE /api/master-bank` | `verifyAuthenticatedRequest` | `eq("user_id", authUser.uid)` / `p_uid` | **AUD-DATA-002:** `PATCH reorder` & `DELETE` lack `private, no-store` |
| `GET, POST /api/resumes` | `verifyAuthenticatedRequest` | `eq("user_id", authUser.uid)` | **AUD-DATA-002:** idempotent replay line 254 lacks `private, no-store` |
| `GET, PATCH, DELETE /api/resumes/[id]` | `verifyAuthenticatedRequest` + UUID validation | `eq("id", resumeId).eq("user_id", authUser.uid)` | **AUD-DATA-002:** `DELETE` lacks `private, no-store` |
| `GET, PUT /api/resumes/[id]/publication` | `verifyAuthenticatedRequest` + owner lookup | Owner resume ID + `updated_at` CAS | Pass |
| `POST /api/resumes/[id]/assist` | `verifyAuthenticatedRequest` + AI quota | Owner resume ID + `revision` CAS | **AUD-DATA-002:** lacks `private, no-store` |
| `POST /api/tailor` | `verifyAuthenticatedRequest` + AI quota | Optional `source_resume_id` scoped to `user_id` | Pass (`AUD-AI-001` minor `job_url` scheme check) |
| `POST /api/ingest-resume` / `parse-pdf` | `verifyAuthenticatedRequest` + AI quota | `authUser.uid` | Pass |
| `POST /api/validate-pdf` | `verifyAuthenticatedRequest` + API quota | Stateless in-memory PDF check | **AUD-DATA-002:** lacks `private, no-store` |
| `GET /r/[slug]` | Public token (24-byte `base64url`, 32 chars) + quota | Only when `published = true`; projected contacts | Pass |

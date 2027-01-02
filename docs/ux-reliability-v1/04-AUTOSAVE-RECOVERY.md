# Resume Buddy V1 — Autosave, Conflict & Draft Recovery

**Date:** 2026-12-23

## 1. Local Backup Stores (IndexedDB)
| Flow | Module | Key / Behavior | Quota Detection |
|---|---|---|---|
| Resume Studio | `src/lib/resume/local-drafts.ts` | Per `uid` + `resumeId` draft backup | `isQuotaError` surfaces `"quota"` status |
| Career Profile | `src/lib/master-bank/local-profile-drafts.ts` | `rb_profile_drafts_v1`, deterministic payload hashing via `hashProfileDraftPayload` | `isQuotaExceededError` handles DOM/Firefox/string variants |
| Onboarding | `src/features/onboarding/services/onboardingPersistence.ts` | `writeOnboardingDraftDetailed` + `useOnboardingDraft` `storageErrorReason` | `"quota"` detection surfaced without crashing |

All three stores are wiped cleanly during sign-out/account switch in `src/components/auth/AuthProvider.tsx`.

## 2. Precision Autosave State Model
Shared wording across `EditorHeader.tsx` and `CareerProfileHeader.tsx`:
- `saving` -> `Saving…`
- `saved` -> `All changes saved`
- `local` -> `Saved on this device`
- `offline` -> `Offline — changes pending`
- `failed` -> `Couldn't save — retry` (clickable button in `EditorHeader.tsx` invoking `onFlush()`)
- `conflict` -> `Newer version available` (`Reload` with discard confirmation + `Save copy` creating an independent duplicate)

## 3. Request Timeouts & Failure Modes (`src/lib/api/client.ts`)
- `DEFAULT_API_TIMEOUT_MS = 20_000` (standard API calls) and `AI_API_TIMEOUT_MS = 45_000` (`ingestResume`, `requestOnboardingAssist`, `analyzeTailoringFit`, `tailorResume`).
- Timeouts throw `ApiClientError` with HTTP `408`, preserving in-memory and IDB edits.
- HTTP `401` renders explicit `"Your session expired"` recovery cards with `"Sign in again"` redirect links on both Dashboard (`T15` PASS) and Studio (`ResumeStudio.tsx`).
- HTTP `404` on Studio shows `"Resume not found"` cleanly without offering useless retry loops.
- HTTP `409` on Studio enters `"Newer version available"` conflict state with `"Save copy"` (`T03` PASS).
- HTTP `500` on Studio keeps user edits intact, shows `"Couldn't save — retry"`, and recovers cleanly on retry click (`T06` PASS).

## 4. Multi-Tab Sync & Navigate-Away Flush
- `useResumeDraft.ts` listens on `BroadcastChannel` to auto-sync clean tabs when another tab bumps the revision, while dirty tabs remain protected from silent overwrite.
- Leaving Studio with pending edits triggers `EditorHeader` confirmation, then runs a keepalive flush on unmount if online and dirty (`T05` PASS: `patchesDelta=1`; `T12` PASS: title synced on Dashboard).
- **Known verification gap (`T02`):** Full browser reload while completely offline without a Service Worker cannot serve uncached HTML routes; offline backup & online recovery logic are verified via unit tests and hook code review (`PARTIALLY VERIFIED`).

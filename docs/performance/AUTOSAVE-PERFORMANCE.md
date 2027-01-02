# Autosave & Mutation Efficiency

## 1. Career Profile (`src/components/profile/useCareerProfile.ts`)

Before optimization, `useCareerProfile` debounced at `900ms` (`AUTOSAVE_DEBOUNCE_MS`) without a `maxWait` bound (allowing continuous typing to delay persistence indefinitely) and rebuilt full HTTP payloads without content-hash no-op deduplication.

Improvements applied:
1. **Bounded `3500ms` `maxWait` Cap (`AUTOSAVE_MAX_WAIT_MS = 3500`)**:
   - Separated `clearDebounceTimer()` (used during `updateDraft` / `useEffect` trailing reset) from `clearScheduledSave()` (used after flush/reset/offline/unmount), guaranteeing saves commit within `3.5s` during sustained typing.
2. **Content-Hash No-Op Deduplication (`lastSavedHashRef`)**:
   - Computes `JSON.stringify(buildProfilePayload(...))` on load (`applyLoadedPayload`), initial cache hit, and save completion; automatic background flushes skip redundant network `PATCH` calls if `candidateHash === lastSavedHashRef.current`.
3. **Coalesced In-Flight Queue (`src/lib/master-bank/autosave-queue.ts`)**:
   - Preserved `runCoalescedSave` single-flight locking (`inFlightSaveRef`) and version checking (`editVersionRef`) so concurrent edits coalesce without dropped keystrokes or racing writes.

## 2. Resume Studio Editor (`src/components/resumes/useResumeDraft.ts`)

Retained existing verified optimizations:
- Deterministic `hashDraftPayload` comparison
- `950ms` trailing debounce + `3500ms` `maxWait`
- Delta field patching against `lastSaved`
- IndexedDB offline persistence (`src/lib/resume/local-drafts.ts`) and cross-tab `BroadcastChannel` sync

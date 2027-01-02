# Client Bundle & Code Splitting Analysis

## 1. Production Chunk Audit (`next build`, `.next/static/chunks/`)

| Metric | Before Optimization (`trace-spa-chunks.json`) | After Optimization (`next build`) | Delta |
|---|---:|---:|---|
| Static `.js` Chunk Files | 51 | 51 | 0 |
| Total Uncompressed Client JS | 2,489,385 B | 2,378,037 B | **-111,348 B (-4.5%)** |
| Server `@google/genai` SDK in Client Chunks | Present (`04g_kosy_pwd2.js`, **144,408 B**) | **0 matches (`genaiClientChunkMatches: 0`)** | **-144,408 B removed from client bundles** |
| Largest Firebase Auth Client Chunk | `119,323 B` (`3rm6w-h--1dph.js`, loaded eagerly on `/`, `/help`, `/preview`) | `115,920 B` (`0mkg8hj6qh46_.js`, lazy-imported) | Deferred off critical path on public routes without session hint |

## 2. Specific Module Splits Applied

1. **`src/lib/ai/gemini-schemas.ts` Extraction**:
   - Moved `parsedResumeGeminiSchema` and `tailorResponseGeminiSchema` (which value-import `{ Type, type Schema } from "@google/genai"`) out of `src/lib/ai/schemas.ts` into server-only `src/lib/ai/gemini-schemas.ts` (consuming `server-only`), updating server callers `src/app/api/tailor/route.ts`, `src/lib/resume/ingest-handler.ts`, and `tests/provider.test.ts`.
   - Eliminated 144,408 B of server Google GenAI SDK code from client bundles across `/create`, `/preview`, `/onboarding`, `/profile`, and `/tailor`.
2. **`src/lib/firebase/config.ts` Pure Helper Extraction**:
   - Separated zero-SDK config/error helpers (`firebaseClientConfig`, `isFirebaseClientConfigured`, `isFirebaseEmulatorConfigured`, `authMessage`, `firebaseErrorCode`) into `src/lib/firebase/config.ts`.
   - Updated `AuthCard.tsx`, `GoogleOneTap.tsx`, `AuthProvider.tsx`, `resolve-post-auth-client.ts`, and `api/client.ts` so non-SDK helper imports no longer drag `firebase/auth` into static entry graphs.
3. **`initializeAuth` Popup Resolver Decoupling (`src/lib/firebase/client.ts`)**:
   - Switched from eager `getAuth(app)` to `initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })` while passing `browserPopupRedirectResolver` explicitly only on `signInWithPopup` and `reauthenticateWithPopup` invocations.
4. **Idle-Deferred Public Auth (`src/components/auth/AuthProvider.tsx`)**:
   - Public routes (`/`, `/help`, `/preview`, `/templates`, `/about`, `/privacy`, `/terms`, `/contact`, `/r/*`) defer dynamic `import("@/lib/firebase/client")` via `requestIdleCallback` when `!readAuthHint()`, saving `@firebase/auth` parsing/download during initial page load while still initializing immediately when signed in or on auth/workspace routes.

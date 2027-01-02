# Application Architecture & Provider Hierarchy

## 1. App Router Route Groups (`src/app/`)

- **Root Layout (`src/app/layout.tsx`)**: Wraps all routes in `<AppProviders>` (theme + React Query + AuthProvider + ToastProvider).
- **Public / Marketing / Static Routes**:
  - `src/app/page.tsx` (`/`)
  - `src/app/help/page.tsx` (`/help`)
  - `src/app/preview/page.tsx` (`/preview`)
  - `src/app/templates/page.tsx` (`/templates`)
  - `src/app/(marketing)/[info]/page.tsx`
  - `src/app/r/[slug]/page.tsx` (public published resume viewer)
- **Workspace Routes (`src/app/(workspace)/`)**:
  - `dashboard/page.tsx` (`/dashboard`)
  - `profile/page.tsx` (`/profile`)
  - `resumes/[id]/page.tsx` (`/resumes/[id]`)
  - `settings/page.tsx` (`/settings`)
  - `create/page.tsx` (`/create`)
  - `tailor/page.tsx` (`/tailor`)
  - `onboarding/page.tsx` (`/onboarding`)
  - `published/page.tsx` (`/published`)
  - `sign-in/page.tsx` (`/sign-in`)

## 2. Client Provider & Shell Stack

```
RootLayout (src/app/layout.tsx)
 └── AppProviders (src/components/providers/AppProviders.tsx)
      ├── ThemeProvider (src/components/theme/ThemeProvider.tsx)
      ├── QueryProvider (src/components/providers/QueryProvider.tsx)
      │    └── QueryClient (src/lib/query/query-client.ts)
      ├── AuthProvider (src/components/auth/AuthProvider.tsx)
      │    └── Firebase Web Auth (src/lib/firebase/client.ts)
      └── ToastProvider (src/components/ui/ToastProvider.tsx)
           └── Workspace Routes -> AuthGateView -> AppShell -> Workspace Components
```

## 3. Data Flow & Storage Layers

- **Authentication**: Firebase Authentication Web SDK (client) issues JWT ID tokens, verified server-side via Firebase Admin (`src/lib/firebase/admin.ts`) in `verifyAuthenticatedRequest()` (`src/lib/auth/verify.ts`).
- **Database**: Supabase PostgreSQL accessed via server-side service role client (`src/lib/supabase/server.ts`) inside Next.js Node runtime API routes (`src/app/api/**`), enforcing `user_id` ownership explicitly in queries alongside PostgreSQL RLS and `take_request_quota` RPC rate limits (`src/lib/security/quota.ts`).
- **AI Processing**: Server-side `@google/genai` (Gemini) with Groq JSON fallback (`src/lib/ai/provider.ts`) triggered only on explicit user actions (`/api/tailor`, `/api/ingest-resume`, `/api/resumes/[id]/assist`).

## 4. Key Baseline Structural Bottlenecks Observed

1. `AppProviders` wraps every route in `AuthProvider`, whose `useEffect` previously pulled and initialized the full `@firebase/auth` SDK (`getAuth()`) synchronously during mount—even on `/`, `/help`, `/preview`, and `/sign-in`.
2. `src/lib/ai/schemas.ts` imported `{ Type, type Schema } from "@google/genai"`, dragging the `144,408 B` (`04g_kosy_pwd2.js` baseline trace) AI SDK into client-side chunks.
3. Server API routes ran sequential Firebase Admin init + optional revocation network check + sequential Supabase RPC/SELECT roundtrips across an Internet RTT of `~218–250ms` per query.

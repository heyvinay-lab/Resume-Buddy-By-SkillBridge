# Request & Network Waterfall Inventory

## 1. `/dashboard` Mount Waterfall (Before Optimization)

Measured via `performance.mark` (`profile-prod.json`, `profile-dev.json`) and live Postgres RTT (`trace-spa-chunks.json`):

```
0ms        HTML + critical JS chunks requested
~66–114ms  TTFB (local) / HTML response arrives
~321–426ms application-bootstrap + react-hydration-start
~329–438ms AuthProvider useEffect -> getAuth() (fb_init) + iframe resolver init
~361–483ms onIdTokenChanged resolves user -> user-identity-available
~409–535ms React Query enabled: Boolean(uid) -> getIdToken() -> GET /api/resumes?view=summary
           [In real dev browser: 2.67s queued due to cold bundle compile + Firebase config/lookup]
~+218–250ms/RTT  Server executes:
             1) fb_admin_init (~227ms prod / ~306ms dev cold)
             2) token_verify (with checkRevoked=true -> Google accounts:lookup HTTPS RPC)
             3) api_quota (Supabase take_request_quota RPC: ~225ms RTT)
             4) profile_lookup (ensureUserProfile SELECT: ~225ms RTT)
             5) db_resumes (tailored_resumes SELECT: ~225ms RTT)
             6) db_publications (resume_publications SELECT: ~225ms RTT)
Post-200ms  ResumeDashboard staggerContainer(0.04) + staggerItem hides/fades 12 cards (~480–700ms)
```

## 2. Live PostgreSQL (Supabase) Single-Query RTT Baseline

Measured via `GET /api/health` (`trace-spa-chunks.json`):
- `cold`: `249.7ms`
- `warm-1`: `218.1ms`
- `warm-2`: `229.8ms`
- `warm-3`: `222.7ms`
- `warm-4`: `224.2ms`

Every sequential Supabase PostgREST call adds **~225ms** directly to server wait time (`TTFB` / XHR wait).

## 3. Largest Unoptimized Client Chunks (Captured Before Split, `trace-spa-chunks.json`)

| Chunk File | Uncompressed Asset Bytes | Notable Contents |
|---|---:|---|
| `3hlm3j5i_j5hx.js` | 261,255 | Framework / core bundle |
| `2olo2e9e-_esu.js` | 229,288 | Shared app / UI runtime |
| `2hdq9lg_mde2x.js` | 164,034 | Vendor bundle |
| `1n29bg42kunfl.js` | 146,619 | Vendor bundle |
| `04g_kosy_pwd2.js` | **144,408** | **`@google/genai` server SDK leaked via `src/lib/ai/schemas.ts`** |
| `3rm6w-h--1dph.js` | **119,323** | **`@firebase/auth` pulled eagerly on public routes** |

Total chunks inspected on SPA flow: `51` files, `2,489,385 B` uncompressed.

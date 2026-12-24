# Resume Buddy Performance Engineering Documentation

Documentation index for branch `performance/resume-buddy-optimization`:

- [FINAL-REPORT.md](./FINAL-REPORT.md) — Executive summary, verified gains, security review, and verification matrix (Sections A–K)
- [SKILL-REGISTRY.md](./SKILL-REGISTRY.md) — Activated skills & audit mapping
- [BASELINE.md](./BASELINE.md) — Unmodified production & development baselines
- [ARCHITECTURE.md](./ARCHITECTURE.md) — App Router structure, provider stack & storage paths
- [REQUEST-MAP.md](./REQUEST-MAP.md) — Request waterfall & Supabase RTT inventory
- [AUTH-PERFORMANCE.md](./AUTH-PERFORMANCE.md) — Client & server authentication lifecycle analysis
- [SERVER-TIMING.md](./SERVER-TIMING.md) — `ServerTimer` instrumentation & endpoint timings
- [DATABASE-PERFORMANCE.md](./DATABASE-PERFORMANCE.md) — Supabase query consolidation & parallelism
- [CACHE-STRATEGY.md](./CACHE-STRATEGY.md) — TanStack Query keys, `staleTime`, prefetch & logout wipes
- [REACT-PERFORMANCE.md](./REACT-PERFORMANCE.md) — Grid render speed, `AppShell` chrome & hydration safety
- [BUNDLE-ANALYSIS.md](./BUNDLE-ANALYSIS.md) — Chunk inventory & `@google/genai` / `@firebase/auth` splits
- [AUTOSAVE-PERFORMANCE.md](./AUTOSAVE-PERFORMANCE.md) — Career Profile & editor debounced coalescing
- [MOBILE-PERFORMANCE.md](./MOBILE-PERFORMANCE.md) — Low-bandwidth `saveData` guards & small-viewport stability
- [ROOT-CAUSES.md](./ROOT-CAUSES.md) — Ranked root causes & Red Lawyer pre-implementation challenge
- [FIX-TRACKER.md](./FIX-TRACKER.md) — Implemented changes mapped to verification tests
- [BENCHMARKS.md](./BENCHMARKS.md) — Before vs After production & development comparisons
- [REGRESSION-TESTS.md](./REGRESSION-TESTS.md) — Automated performance & isolation regression coverage
- [NEXT-SESSION.md](./NEXT-SESSION.md) — Merge & live-emulator verification checklist

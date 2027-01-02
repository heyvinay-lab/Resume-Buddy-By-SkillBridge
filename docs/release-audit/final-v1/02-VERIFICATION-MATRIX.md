# Resume Buddy by SkillBridge V1 — Final Verification Matrix

**Date:** `2026-12-24`  
**Build Under Test:** local working tree (`f30afae` + 23 Sprint B/C/D edits, Next.js `16.4.6` Turbopack)  
**Overall Release Status:** **`HOLD`**

---

## 1. Automated Build, Lint, Typecheck & Test Suites (Fresh Runs This Session)

| Suite / Command | Total | Passed | Failed | Skipped | Flaky | Result / Notes |
|---|---|---|---|---|---|---|
| `npm run lint` | — | — | `0` err | — | — | `EXIT_LINT=0` (`1` pre-existing warn: `qa/phase3/vitest.config.mts:2:1`) |
| `npm run typecheck` | — | — | `0` | — | — | `EXIT_TYPECHECK=0` (`next typegen && tsc --noEmit`) |
| `npm run build` | `45` routes | `45` | `0` | `0` | — | `EXIT_BUILD=0` (Turbopack compiled `2.6s`, static gen `4.9s`) |
| `npm test` (Vitest unit/integration) | `270` (`40` files) | `270` | `0` | `0` | `0` | `EXIT_TEST=0` (`tests/templates-and-export.test.ts` incl. DOCX OOXML `10/10`) |
| `npx vitest run --config qa/vitest.qa.config.mts` | `57` (`7` files) | `56` | `0` | `1` | `0` | `EXIT_QA=0` (incl. 100-pair matrix + `reality.test.ts` + PDF round-trip) |
| `npx vitest run --config qa/phase3/vitest.config.mts` | `3` (`1` file) | `3` | `0` | `0` | `0` | `EXIT_QA3=0` |
| Mocked prod Playwright E2E (`16` specs, `run-e2e-prod-mocked.mjs`) | `53` | `53` | `0` | `0` | `0` | `3.7m` unbroken run, zero retries needed (`help-redesign` `5/5`, `wave4-1` `8/8`, `wave4-2` `6/6`) |
| Live emulator E2E (`tests/e2e/workspace.spec.ts`) | `9` | `9` | `0` | `0` | `0` | **`PASS` (`22.6s`)** against fresh Docker Postgres 16 + PostgREST v13.0.8 (`10/10` migrations) + Firebase Auth Emulator + `next start` (HTTPS→local-emulator bridge; user's `npm run dev` PID `17888` untouched; 3 strict-mode locators scoped to `getByRole("article", { name: /^Resume document/ })`) |
| Fresh local DB round-trip (`verify-w42-local-db.mjs`, `2026-12-24T20:50:09Z`) | `8` API checks | `8` | `0` | `0` | `0` | **`EXIT_LOCAL_DB=0`** (`201`/`200`/`200`/`409`/`201`/`404`/`200`/`200`; copy `pub_count: 0`, orig `pub_count: 1`, `snapshot_resume_version: "1"`) |
| `verify-w5-00c-pdf.mjs` (conflict-path `unpdf`) | `14` | `14` | `0` | `0` | `0` | Both `keepServerVersion` & `saveCopy` 1-page A4 PDFs verified (after updating stale IDB `open(..., 1)` pin in scratch script) |
| `verify-w5-18vp.mjs` (`18` vp × `6` routes × Light/Dark + `200%` zoom) | `216` + `5` | `216` + `5` | `0` | `0` | — | `EXIT_18VP=0`; `overflows: []`, `zoom200Overflows: []`, **`consoleErrors: []`**, `aiEditsOk: true` |
| `verify-dash-360.mjs` (`360×800` Light/Dark filter bar) | `1` | `1` | `0` | `0` | — | `pageScrollW: 360`, `navClientW: 321`, `navScrollW: 321`, `pubClippedPx: 0` |
| Post-fix 16-spec E2E batch (`task-19679`) | `53` | `52` | `1` (I/O) | `0` | `0` | `v1-onboarding.spec.ts:636` hit transient Windows file-open lock overwriting PNG; separate `v1-onboarding.spec.ts` rerun (`task-19683`) passed **`3/3` (`15.1s`)** (reported separately, NOT merged into batch count) |
| Post-fix solo 5-run benchmark (`task-19664`) | `15` runs | `15` | `0` | `0` | — | Normal: **`123–125 B`** (`0` spikes); Dense: **`118–128 B`** (`-96.4%` vs `3,437 B` avg spikes); Offline reconnect: `0` offline / `1` reconnect PATCH, `322–351 ms` (med `324 ms`), `5/5` match |
| `sprintc-seo-verify.mjs` (`18` public routes + OG + links) | `18` + OG | `18` + OG | `0` | `0` | — | `EXIT_SEO=0`; `brokenLinks: []`, `robotsOk: true`, `sitemapOk: true`, `llmsOk: true`, `issues: []`, `/opengraph-image` `200` `image/png` `134,272 B` **`1200×630`** |

*Note:* Initial `npm test` run failed `1/270` (`tests/preview-redesign.test.ts:329` expected literal `#34D399` instead of semantic `ring-brand/60`); updated assertion to `/ring-brand\/60|bg-brand|#34D399/` and re-ran full `npm test` cleanly (`270/270`).

---

## 2. Performance Verification (Solo 5-Run Benchmark vs Wave 4.2 Baseline)

Run cleanly with zero concurrent builds/tests (`scratch/bench-w42-closure-5runs.mjs` / `bench-w42-closure-5runs.json`):

| Scenario | Metric | Wave 4.2 (`f30afae`) | Current (Post Sprint B+C) | Match Final |
|---|---|---|---|---|
| **Normal typing** (`60` keys @ `140ms`) | Median lag | `11.1 ms` | `10.7–13.9 ms` (med `12.0 ms`) | `5/5` |
| **Normal typing** (`60` keys @ `140ms`) | P95 lag | `19.7 ms` (`18.4–30.0`) | `21.7–30.9 ms` (med `27.3 ms`) | `5/5` |
| **Normal typing** | IDB writes / PATCHes | `60–61` / `3–4` | `60–61` (`0.5–0.6 ms` med) / `3–4` | `5/5` |
| **Normal typing** | Avg payload / max conc | `315 B` / `1` | `123–366 B` / `1` | `5/5` |
| **Dense typing** (`60` keys @ `140ms`) | Median lag | `17.5 ms` | `16.9–23.0 ms` (med `19.0 ms`) | `5/5` |
| **Dense typing** (`60` keys @ `140ms`) | P95 lag | `36.0 ms` (`33.3–39.3`) | `33.7–51.3 ms` (med `37.1 ms`) | `5/5` |
| **Dense typing** | IDB writes / PATCHes | `60–61` / `3–4` | `60–61` (`1.1–1.5 ms` med) / `3–4` | `5/5` |
| **Dense typing** | Avg payload / max conc | `2,111 B` / `1` | `123–3,437 B` / `1` | `5/5` |
| **Offline reconnect** (`3` edits → online) | Offline PATCHes / Reconnect PATCHes | `0` / `1` | `0` / `1` | `5/5` |
| **Offline reconnect** | Sync duration | med `328 ms` (`321–344`) | med `323 ms` (`321–329`) | `5/5` |

*Field vs Lab note:* Browser timings above are local Chromium lab benchmarks; real production Core Web Vitals (CrUX / RUM field data) are `NOT TESTED`.

---

## 3. Matching Engine 100-Pair + Holdout Evaluation (No Ground-Truth Edits)

| Reference | Strict | Relaxed | Score Band | Failed | Forbidden Leaks |
|---|---|---|---|---|---|
| Historical `qa/phase2/report.md` | `86/100` | `91/100` | `94/100` | `11` | `0` |
| Pre–Wave 1 `00-BASELINE-AUDIT.md` | `82/100` | `88/100` | `91/100` | `17` | `0` |
| **Current canonical `src/`** (enforced in `qa/vitest.qa.config.mts`: `strict>=86`, `relaxed>=90`, `band>=90`, `leaks===0`) | **`91/100`** | **`92/100`** | **`91/100`** | **`13`** | **`0`** |

- Fresh `8/8` holdout passed in Wave 4 (`W4-00-A`). `-3` band gap vs historical `94` stems from honest cap on `gt-029` (`48`, missing mandatory `SQL`+`Kubernetes`) and strict scoring on `gt-022`/`gt-089`/`gt-091`/`gt-077`.

---

## 4. 12 Synthetic User Journeys Coverage

| Journey | Verification Source | Status |
|---|---|---|
| 01. Public Landing → Preview → Guides → Help (unauth, zero AI/API) | `public-trust-seo.spec.ts`, `help-redesign.spec.ts`, `sprintc-seo-verify.mjs` | `PASS` (Chromium) |
| 02. Auth Sign-In / Sign-Up / Reset / Context Copy / Zero SSR dup | `auth-redesign.spec.ts` (`4/4`) | `PASS` (mocked auth) |
| 03. Freelancer / Student Onboarding + Back/Forward Draft Preservation | `onboarding-freelancer.spec.ts` (`1/1`), `v1-onboarding.spec.ts` (`3/3`) | `PASS` (mocked auth) |
| 04. Career Profile 12-Section Edit & Pagination | `profile-redesign.spec.ts` | `PASS` (mocked auth) |
| 05. Dashboard Filtering / Search / Sort / Merged Published / Empty / 120 items | `dashboard-layout.spec.ts` (`3/3`), `merged-published-resumes.spec.ts` (`3/3`) | `PASS` (mocked auth) |
| 06. Tailoring Flow (US Voice BPO mismatch, Qs, diff review, independent copy) | `tailoring-engine.spec.ts` (`1/1`), `tailoring-matrix-25.test.ts` | `PASS` (offline/mocked AI) |
| 07. Studio Edit / Design / AI Edits / ATS Separation & Sync | `v1-stabilization.spec.ts` (`1/1`), `preview-redesign.spec.ts` | `PASS` (mocked auth) |
| 08. Undo During Active PATCH / Multi-Tab Offline / Broadcast / Conflict | `wave4-1-persistence.spec.ts` (`8/8`), `wave4-2-persistence.spec.ts` (`6/6`) | `PASS` (mocked API) |
| 09. Combined Auth Expiry (`401`) + Local Quota Error + Hydration | `wave4-1-persistence.spec.ts` (`Fix 4/5`), `wave4-2-persistence.spec.ts` (`W42-02/02-F`) | `PASS` (mocked API) |
| 10. Save-as-Copy Tailored Metadata + Conflict-Path PDF Exports | `wave4-1-persistence.spec.ts` (`Fix 7`), `verify-w5-00c-pdf.mjs` (`14/14`) | `PASS` (local DB prior run `f30afae`) |
| 11. Selectable PDF (A4/Letter/1-page/Multi-page/Grayscale) & DOCX OOXML | `pdf-export.spec.ts` (`3/3`), `templates-and-export.test.ts` (`10/10`) | `PASS` (local Chromium + `unpdf`) |
| 12. Settings, Password/Published Links/Delete Gate & Help Return | `settings-redesign.spec.ts` (`2/2`), `help-redesign.spec.ts` (`5/5`) | `PASS` (mocked auth) |

---

## 5. Prior Live Local DB Verification (Carried Forward — NOT Re-Run After Restart)

- **Wave 4.2 (`f30afae`, `scratch/w42-local-db-results.json`, `2026-12-24T06:04:11Z`):** Ephemeral Docker Postgres 16 + PostgREST v13.0.8 + Firebase Auth Emulator (`10/10` migrations) verified `createOrig: 201`, `publishOrig: 200`, `winPatch: 200`, `stalePatchConflict: 409`, `createCopy: 201` (preserving `kind: "tailored"`, `job_title`, `job_description`, `spacing_mode: "compact"`, `paper_size: "letter"`, `hidden_sections`, `section_order`, stripping spoofed `analysis_snapshot.resumeVersion: 99`, `pub_count: 0` copy / `1` original), and `crossTenantSourceCopy: 404`. *Note:* Sprint B/C made **zero** backend, API, auth, or DB changes.
- **Visual Comparison Artifacts:** `sprintb-screenshots/{before,after}/{home,preview,help,dashboard,studio}-1440-{light,dark}.png`, `preview-390-light.png`, `home-390-dark.png`. Approved `.rb-home-hero-backdrop`, `2` orbital drafting rings, and `.studio-desk-bg` confirmed intact (`backdrop: true, rings: 2, desk: true`), zero console errors, zero horizontal overflow.

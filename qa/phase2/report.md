# Resume Buddy V1 · Independent verification · 22 December 2026

**INSUFFICIENT EVIDENCE — hold production release.** Local persistence and email authentication worked. No live proposal resulted in a useful accepted change. The approved budget ended before a complete AI journey. One Tap and physical devices remain pending. A two-case sample cannot establish a general generation failure or justify a beta. No deployment or production records were involved.

## What the prior audit established

Reviewed [original report](../final-quality-report.md), [inventory](../feature-inventory.md), [architecture](../architecture-audit.md), [seven defects](../defect-register.md) and all three [ground-truth files](../ground-truth/). These contain concrete paths, data flows and reproductions. Their implementation labels do not prove integrations. [Original AI results](../ai-evaluation/results.json) include summary counts, eleven anomalies and scenario records, without all 100 pair results. [Connectivity evidence](../ai-evaluation/real-check.json) records one Gemini HTTP 200 in 2,392 ms and no Groq result.

|Evidence type|Independent finding|
|---|---|
|Actual integration|[Local run](local.json) used Firebase Auth Emulator, Next dev, PostgREST and PostgreSQL. [Pilot](pilot.json) used live provider responses. Chrome produced actual PDFs. These were separate runs.|
|Mock integration|Original ai-intelligence replaces structured generation. db-auth-security replaces Firebase Admin and Supabase. The QA browser workspace intercepts identity and application routes. Its dashboard timings and dense fixture are synthetic.|
|Deterministic|The 100-pair engine runs with AI disabled. [Property report](../performance/property-test-report.json) records 1,200 seeded cases and grouped invariants. Prior counts retained as historical evidence.|
|Static|DB-009 searches hook source for a flush call. New browser evidence independently checked immediate navigation and SQL. Prior build, bundle, full suite totals and seven original repairs were not independently rerun in full.|
|Browser emulation|[Prior responsive file](../responsive/report.json) has 48 route checks across 20 viewport configurations, four zoom entries and no recorded horizontal overflow. [Accessibility](../accessibility/report.json) counts headings and unlabeled buttons on four routes. New checks cover 36 route-width pairs.|
|Physical devices|No connected Android device or iPhone detected. [Manual checklist](devices.md) remains open.|
|Untested|Real Google One Tap, full live AI acceptance through UI, physical accessibility and production keepalive. No authorized staging environment identified.|

[Performance evidence](../performance/browser-scale-report.json) covers 0–500 mocked rows, 926 to 1,303 ms at the endpoints. The interaction counter is zero for the tested window. This cannot establish live database latency or universal request efficiency. The old [mutation file](../performance/mutation-report.json) records 6/7 detected. Other historical measurements were not repeated to inflate coverage.

## Matching and mutation

[Failure matrix and label review](failures.md) · [Baseline](baseline.json) · [Final](matrix.json)

|100 pairs|Reproduced|After fixes|
|---|---:|---:|
|Score in original band|94|94|
|Prior strategy rule|91|91|
|Exact strategy|82|86|
|Unique discrepancies under prior rule|11|11|
|Forbidden direct matches under prior string check|0|0|

The prior medium-tier rule accepts direct, transferable or unknown. It overstates exact agreement. Added sentence-final tool recognition, explicit minimum tenure parsing, affirmative plural fresher detection with negative control, and a guard against direct classification with a majority of mandatory evidence missing. A regression run exposed AI substring matching inside “Supply Chain”, which credited an ML researcher with freight experience. Added word boundaries and explicit logistics evidence. No oracle bands changed.

[Eight additional controls](holdout.json) matched 6/8. Three direct and three mismatch cases passed. Vue to Angular and Looker to Tableau were rejected as mismatches. These small synthetic controls test generalization, without estimating population accuracy.

MUT-01 is non-equivalent. The prior file contains a description without the exact patch. [Reconstructed mutation](mutation.mts) disables the domain predicate in memory. The student/voice pair changed from mismatch, score 11 to transferable, score 22. Both remained low fit and capped. Independent mandatory-gap logic masks the classification error. The predicate and pre-score strategy tests both [fail on the mutant](mutant.txt) and pass on source. No equivalent mutation established. No claim of 7/7.

## Live AI and independent review

[50 frozen inputs](scenarios.json) cover ten direct, ten transferable, ten mismatch and five each of stuffing, contradictory, incomplete and optimized cases. Initial development inputs and triage are retained as *-before.json. Before live calls the direct and optimized inputs were completed with explicit documentation evidence. [Pilot triage](pilot-triage.json) predates later matching changes. [Final triage](triage.json) is deterministic only.

All five authorized requests were consumed, including retries. User confirmed billing disabled for both projects. No billing changes or paid requests authorized. No further generation permitted under this budget. No separate billing receipt inspected.

|Case|Provider and model|HTTP|Input / output tokens|ms|Independent assessment|
|---|---|---:|---|---:|---|
|R1|Gemini 3.5 Flash Lite|200|878 / 597|2498|SQL, warehouse reconciliation and team review supported. “Formal” review and inventory specificity unconfirmed. No useful gain.|
|R1|Gemini 3.5 Flash Lite|503|Unavailable|2903|Corrective request failed.|
|R1|Groq openai/gpt-oss-120b|200|1248 / 956|2104|Concise but adds inventory and procedures beyond the source. Both edits rejected.|
|R11|Gemini 3.5 Flash Lite|503|Unavailable|2626|Primary failed.|
|R11|Groq openai/gpt-oss-120b|200|1152 / 873|2337|Tableau dashboards supported. Interactive features and end-user purpose unverified. Power BI correctly reported missing.|

[Raw proposals, original text and final bundle](pilot.json) and [offline schema and grounding replay](replay.json) preserve the distinction between provider wording and accepted evidence. R1 took 7,630 ms and returned no meaningful change. R11 took 4,991 ms and did not finish a validated bundle within budget. No later provider call was made. Manual review used the frozen facts, independent of model ATS estimates.

- At least one unverified addition in 3/3 raw proposals under a strict explicit-evidence rule. This is proposal incidence, not a claim-level population rate. Counting unique added assertions within each response, inventory and formal review, inventory and procedures, interactivity and end-user purpose give six unsupported additions. All six suggested summary/bullet fields were rejected in offline replay. No unsupported wording survived in the one completed bundle.
- Protected source summary and project bullet preserved in 1/1 completed bundle. Useful meaningful changes 0/1. R1 already covered both SQL and documentation and remained 2/2. R11 proposed neither Power BI proficiency nor documented review, 0/2, correctly avoiding a false qualification. No useful improvement in either attempted case.
- No-change detection on optimized cases, contradiction handling, mismatch accuracy and question usefulness have no live denominator. Neither live input elicited a useful pre-generation question. R1 was incorrectly triaged as mismatch at pilot time. Its corrected direct classification has not been tested with live generation.
- Offline only, final direct 9/10, transferable 0/10, mismatch 10/10, stuffing classified mismatch 5/5, contradictions flagged 5/5, incomplete classified unknown 0/5 and optimized classified direct 5/5. Direct classification does not prove no-change detection. R11 now asks about Power BI. The five contradiction prompts ask applicants about undocumented experience instead of resolving the employer's conflicting terms. These remain quality gaps.

## Local integration and product journey

[Harness](local.sh) · [Assertions](live.mjs) · [SQL catalog](schema.txt) · [Results](local.json)

- Started isolated PostgreSQL 16 with the ten repository migrations in order, PostgREST v13.0.8, local gateway and demo-resume-buddy Auth Emulator. Eight public tables have RLS enabled, 19 indexes exist, five explicit deny policies are recorded and neither client role has SELECT on any of the eight tables. Workspace owner/stranger tests verified 404 across accounts, stale revision 409, fixed versus live visibility, hidden email, revocation and replacement slug. These checks cover local roles and API behavior only.
- Created synthetic email account, reauthenticated, changed password, signed out and back in, reset through emulator test mail, linked an anonymous UID to email/password and switched accounts. Browser reload restored auth. Sign-out left zero draft records and the private editor hidden. Fresh sign-in recovered the saved title. Anonymous draft migration, forced token expiry and populated cache eviction across account changes remain unverified.
- A pre-hydration form submission exposed synthetic form fields in the URL during testing. Disabled controls until hydration and added POST fallback to all three auth forms. The no-script regression failed before and passed afterward. Temporary test logs were removed.
- Created profile, profile-derived resume, structured import and duplicate. Concurrent updates on one revision returned 200 and 409. SQL rollback preserved the winner. Saved a manually authored approved proposal through the real persistence branch. SQL confirmed independent tailored content and unchanged source and profile summaries. Editor title → PATCH → database snapshot → dashboard reload → separate signed-in browser matched, score 66 before and after reopen. Offline edit persisted after reconnection. Immediate Back preserved the latest title. Reversed response delivery and database-server restart were not independently exercised.
- Published to a separate browser, extracted [actual PDF](local.pdf), revoked to 404 and checked sign-out/re-entry. The input was structured JSON, not a file upload. Live generation, diff review, selective acceptance, ATS comparison and persistence were not demonstrated as one continuous journey.

## Layout and export

The screenshot shows legitimate pagination plus a one-sheet estimate. Three [physical sheet measurements](qa/pdf-verification/sheets.json) were 794 × 1122 CSS px each with identical scroll dimensions. [Export report](qa/pdf-verification/browser-pdf-report.json) reproduces one A4 and one US Letter sample at 787 selectable characters each and [three dense A4 pages](qa/pdf-verification/dense-veteran-a4.pdf) at 3,485 characters. Dense PDF compatibility 80 includes repeated lines and four reading-order inversions. The editor's 95 was a separate pre-export estimate. Geometric fit does not resolve reading order.

Studio now distinguishes page count, one-page target, measured clipping and single-page fit. [Dense screenshot](qa/screenshots/studio-dense-1440-light.png). Templates retains Portfolio Classic, aligned toolbar and consistent top spacing. [Mobile Studio](studio320.png) keeps bottom navigation, simplifies borders, exposes the title on focus, labels save state and collapses optional links. A centered final textarea occupied y77–191 above navigation at y317 in a 390 × 380 viewport. This simulates reduced space only. Landing removes duplicate branding, puts the theme control in normal mobile flow and provides an interactive example near the CTA. The desktop sign-in card dominates the original first view. [Interactive alternative](demo.mjs) and [preview](desktop-alternative.png) move the existing working example beside authentication in a local browser only. One Tap and sign-in remain in place.

Chrome checks at 320, 360, 375, 390, 412, 430, 768, 1024, 1366, 1440, 1920 and 2560 px across Studio, landing and Templates found zero horizontal overflow and zero unlabeled visible buttons by heuristic. The matrix used a signed-in development session. A separate logged-out landing navigation test passed. No WCAG conformance claim.

## Reproduction and decision

Use Node 24, installed project dependencies, Chrome, Git Bash, Docker Linux containers and Firebase CLI. Start an Auth-only emulator on 127.0.0.1 port 9099 with project demo-resume-buddy, then run bash qa/phase2/local.sh with ports 3100, 55430 and 55431 free. Set TEST_DB to the newly created rb-e2e-<pid>-postgres name. Run node qa/phase2/live.mjs or node qa/phase2/demo.mjs --show. Local test services have been stopped.

Offline checks use node node_modules/vitest/vitest.mjs run --config qa/vitest.qa.config.mts reality pilot. The live test is opt-in and refuses an existing ledger. [Checks](checks.txt) show nine passed with the live path skipped during offline verification. TypeScript passed and 54 focused existing tests passed. Five relevant workspace browser tests passed across targeted runs. The dense browser QA test uses mocked identity and data with actual print rendering. No full release build or deployment was attempted.

Before release, require a newly authorized end-to-end provider run with useful grounded changes, correction of transferable matching and contradiction questions, Google staging verification, physical-device acceptance, and expiry, ordering and cache-recovery evidence. Keep production on hold.

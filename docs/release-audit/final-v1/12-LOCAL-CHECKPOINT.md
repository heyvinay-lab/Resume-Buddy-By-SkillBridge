# Resume Buddy V1 local checkpoint

Branch `performance/resume-buddy-optimization` at `60a8193` plus the listed working changes. No commit or deployment is authorized by this record.

## Local acceptance · 2026-12-29

Build `ufJo5v56kSkrSvgBYkKT7` supersedes `TnsZOyF51F-FnMuB62RXj`. No material local blocker remains. Production is on hold.

- SG-01 passed in the focused 3/3 run and in the full batch. The real logout UI cleared both stores. After same-account login the frozen writer resumed without recreating either store's rows. The separate delayed operation returned `skipped_session`. Zero unexpected PATCH requests, accepted content at revision 11, genuine edit saved as revision 12. A short-lived synthetic token triggered one mocked refresh and preserved the two-tab generation and nonce.
- The auth spec created a unique temporary directory for ten screenshots. No captures or assertions removed. The recovery callback now lists the stable clearTimers callback in its dependencies.
- Lint passed with only the historical Phase 3 config warning. Typecheck and build passed with 45/45 static pages. Application tests passed 330/330. QA passed 56 with the opt-in live pilot skipped, and Phase 3 passed 3/3. The 42,000 watermark and 54,000 session transitions are model simulations.
- One repository runner invocation passed all 77 Chromium tests across 21 specs in 4.5 minutes. No selective results were added. Logs are in the local evidence folder `session-p0-evidence/closure-20261229-033230`. All 23 A+B SHA-256 hashes match.

## Proposed commit manifest

Review A → B → C → D. A and B preserve the 23-file baseline. D includes the separate sitemap regression so A stays identical to the accepted nine-file set. Evaluate the complete checkpoint together. The full test batch applies to the combined tree. Review each staged diff and use literal Git paths for bracketed route segments. Exclude all unlisted paths, especially screenshots, temporary artifacts, credentials, generated QA results, historical snapshots and `New Text Document.txt`. Raw logs stay outside Git.

### A · 9 files

`fix(a11y): restore accessible controls and include all eligible sitemap entries`

```text
src/app/guides/[slug]/page.tsx
src/app/sitemap.ts
src/components/navigation/BrandIdentity.tsx
src/components/navigation/EditorHeader.tsx
src/components/preview/PreviewStatusFeedback.tsx
src/components/preview/ZoomControls.tsx
src/components/resumes/ResumeFields.tsx
src/components/resumes/ResumeStudio.tsx
tests/auth-redesign.test.ts
```

### B · 14 files

`fix(ai): redact onboarding and tailoring inputs and protect provider logs`

```text
src/app/api/onboarding/assist/route.ts
src/app/api/resumes/[id]/assist/route.ts
src/components/onboarding/OnboardingStudio.tsx
src/features/onboarding/services/onboardingAI.ts
src/features/tailoring/services/tailoringEngine.ts
src/lib/ai/prompts.ts
src/lib/ai/proposals.ts
src/lib/ai/provider.ts
src/lib/ai/sanitize-pii.ts
src/lib/ai/schemas.ts
src/lib/api/client.ts
tests/ai-privacy-redaction.test.ts
tests/onboarding-privacy-route.test.ts
tests/provider.test.ts
```

### C · 17 files

`fix(persistence): preserve drafts and reject discarded or signed-out writes`

```text
src/components/auth/AuthProvider.tsx
src/components/resumes/useResumeDraft.ts
src/lib/resume/draft-controller.ts
src/lib/resume/local-drafts.ts
tests/e2e/wave4-1-persistence.spec.ts
tests/e2e/wave4-2-persistence.spec.ts
tests/e2e/wave4-3-conflict-race.spec.ts
tests/e2e/wave4-4-durability-p0.spec.ts
tests/e2e/wave4-5-discard-p0.spec.ts
tests/e2e/wave4-6-discard-watermark.spec.ts
tests/e2e/wave4-7-session-generation.spec.ts
tests/resumes-draft-hook.test.ts
tests/wave4-1-persistence-fixes.test.ts
tests/wave4-3-conflict-race.test.ts
tests/wave4-4-durability-p0.test.ts
tests/wave4-5-discard-p0.test.ts
tests/wave4-6-discard-watermark.test.ts
```

### D · 16 files

`test(release): isolate screenshots, package mocked checks and record local acceptance`

```text
CURRENT_TASK.md
docs/project/10_KNOWN_ISSUES.md
docs/project/11_AGENT_HANDOFF.md
docs/project/12_RELEASE_GATE.md
docs/project/EXECUTION_STATE.json
docs/release-audit/final-v1/06-FINAL-NONPROD-VERIFICATION.md
docs/release-audit/final-v1/07-FINAL-STABILIZATION.md
docs/release-audit/final-v1/08-P0-CORRECTNESS-CLOSURE.md
docs/release-audit/final-v1/09-DISCARD-PERSISTENCE-CLOSURE.md
docs/release-audit/final-v1/10-DURABLE-WATERMARK-CLOSURE.md
docs/release-audit/final-v1/11-SESSION-GENERATION-CLOSURE.md
docs/release-audit/final-v1/12-LOCAL-CHECKPOINT.md
scripts/run-e2e-mocked.mjs
tests/e2e/auth-redesign.spec.ts
tests/e2e/v1-onboarding.spec.ts
tests/sitemap-cap.test.ts
```

## Isolated staging handoff

- [ ] Obtain owner approval for the reviewed commit IDs and a private staging URL. Record the last known-good artifact and environment configuration before deploying. Disable indexing and live AI by default.
- [ ] Use a separate Firebase project with synthetic accounts. Configure the staging hostname, authorized origins and callback URLs. Exercise sign-in, reset, token refresh, logout and same-account re-entry with a suspended second tab.
- [ ] Use an isolated Supabase project with synthetic rows only. Match the approved schema, check resource ownership and keep privileged keys server-only. Review DB-010 separately before any rollout.
- [ ] On the authorized HTTPS origin, manually verify Google One Tap with a test account, cancellation, fallback sign-in and logout cooldown.
- [ ] Require separate owner approval for live AI, billing status, provider limits and a request cap including retries. Use synthetic inputs and check redaction and factual grounding before enabling access.
- [ ] On physical Android Chrome and iPhone Safari, verify editing, offline recovery, reopen, logout and export. Complete manual screen reader and Word or LibreOffice checks.
- [ ] Prepare a separate production configuration checklist for origin, Firebase project, Supabase project, server secrets, provider switches and logging. Verify isolation and obtain production approval independently.
- [ ] Rehearse rollback in staging. Stop rollout for failed login, unexpected writes, missing drafts or private data exposure. Restore the prior compatible artifact and configuration. Verify IndexedDB v4 compatibility before rollback, preserve unsynced drafts and do not clear browser storage as a workaround.

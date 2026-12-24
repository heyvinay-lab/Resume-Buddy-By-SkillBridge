# Pending Work

1. **CI / Emulator Execution (`AUD-ENV-001`):**
   - Start Docker Desktop + Firebase Auth Emulator (`127.0.0.1:9099`) and run `tests/e2e/workspace.spec.ts` lines `61, 73, 116, 170, 207, 235, 246` to verify real emulator end-to-end member editing, public share isolation/revocation, multi-page PDF text selection (`pdftotext`/`pdfinfo`), and 3-beat onboarding in CI or local Docker environment.
2. **Release Decision:**
   - Review `docs/audit/21-FINAL-REPORT.md` and `git diff` cleanly before committing/merging `audit/resume-buddy-quality-hardening` into target release branch.

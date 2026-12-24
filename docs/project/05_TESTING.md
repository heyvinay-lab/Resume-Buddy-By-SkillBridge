# Verification protocol

For future code changes run the commands in [AGENTS.md](../../AGENTS.md) from root. Use npm run test:e2e for browser changes with local fixtures and provider mocks. Check environment isolation first. Keep old evidence immutable and capture new outputs separately.

- Record run ID, dirty source manifest, configs, dependency lock digest, runtime, port, fixture IDs and exact commands. Recheck hashes at finish. Distinguish unit, integration, mocked provider and live results.
- Run targeted Phase 3 cases with npx --no-install vitest run --config qa/phase3/vitest.config.mts when installed. Freeze expected labels before evaluation. Report strict confusion counts, holdout misses and eligibility separately. Keep prior misses as regression cases once tuned.
- Use synthetic data, Firebase Auth Emulator email/password accounts and disposable local persistence. Verify sign-out, account switch, conflict and recovery separately. Real One Tap remains pending manual owner testing.
- For documentation-only changes verify paths, cross-links, coverage and scope. No build or application rerun required.

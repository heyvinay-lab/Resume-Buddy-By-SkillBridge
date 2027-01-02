# Post-V1 Notes & Optional Future Enhancements

V1 onboarding implementation and verification are complete within scope. Optional enhancements deferred intentionally out of V1:
1. Optional automated cloud draft sync endpoint if cross-device incomplete-onboarding resume sync becomes desired (keep indexed per-UID and optional so zero-request local editing remains default).
2. Expanded domain-specific role dictionaries (medical, legal, mechanical, humanities) inside `src/features/onboarding/data/` as user analytics guide demand.
3. Optional E2E run against a local Firebase Auth Emulator + disposable local Supabase branch alongside existing Playwright mock-isolated coverage.

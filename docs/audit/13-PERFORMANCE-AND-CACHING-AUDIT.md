# 13 — Performance & Caching Audit

## Strengths Observed
- Root `AppProviders` (`src/app/layout.tsx:43`) initializes one shared `QueryProvider` (`staleTime: 60s`, `gcTime: 15m`, non-retryable `4xx/429/AbortError`) + `AuthProvider` + `ToastProvider`.
- `GET /api/resumes?view=summary` avoids transferring `tailored_content`, `job_description`, and `diff_items` JSONB blobs on dashboard loads.
- `ResumeThumbnail` avoids mounting `ResumeRenderer` (`ResizeObserver` + binary-search `Auto Fit`) per dashboard card; `IntersectionObserver` (`rootMargin: 240px`) lazily reveals off-screen thumbnails beyond index `5`.
- Dynamic code splitting (`next/dynamic` `ssr: false` or dynamic `import()`) is applied to `AiEditsPanel`, `AtsScorePanel`, `LayoutControlsPanel`, `PublicationPanel`, `ManageSharingDialog`, `ResumeImportModal`, `LazyPrintRenderer`, and `@/lib/resume/export-docx`.
- Pre-change baseline JS chunks: `50` files (`2,479,796` bytes total on disk), initial transfer on `/`: `294,068B`, `/help`: `279,075B`, `/preview`: `375,616B`.

## Confirmed Finding (`AUD-PERF-001`, P1)
- `LandingAccess.tsx:79-89` wraps `<WorkspaceAccess />` in a **duplicate `<MotionRoot>`, `<ToastProvider>`, and `<AuthProvider>`** despite `RootLayout` already wrapping the entire tree in `<AppProviders>`. On `/`, this instantiates two parallel Firebase auth listeners, detached toast portals, and duplicate provider context allocations. Cleanly reuse `useOptionalAuth()` as `SharedHeader` does (rendering `<WorkspaceAccess />` directly under `AppProviders`, keeping fallback only if rendered completely standalone).
- Plus **AUD-CACHE-001** stale Query cache synchronization gaps on delete, duplicate, reorder, and Studio sharing mutations.

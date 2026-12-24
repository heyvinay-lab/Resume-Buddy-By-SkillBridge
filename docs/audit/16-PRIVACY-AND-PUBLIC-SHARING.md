# 16 — Privacy & Public Sharing Audit (`/r/[slug]`)

- **Slug Entropy:** `PUT /api/resumes/[id]/publication` (`src/app/api/resumes/[id]/publication/route.ts:59`) mints `randomBytes(24).toString("base64url")` (192 bits entropy, 32-char URL-safe token matching DB `check (slug ~ '^[A-Za-z0-9_-]{32}$')`).
- **PII Projection (`projectPublication` in `src/lib/resume/publication.ts`):**
  - Strips internal DB IDs (`user_id: ""`, synthetic item IDs `${key}-${index}`, `custom-${index}`, `entry-${entryIndex}`), hidden sections (`hidden_sections`), hidden entries (`visible === false`), unallowed URL protocols (`safeResumeUrl`), and unchosen contact fields (`contacts` checklist — defaulting to `["full_name"]` only).
  - Applies projection on both initial snapshot creation/update AND live projection mode (`mode === "live"`), so hidden emails/phones/social links never leak in HTML/RSC props.
- **Revocation & Unpublish:**
  - `unpublish` sets `published = false`; `revoke` deletes row with `.eq("updated_at", row.updated_at)` concurrency check.
  - Both immediately cause `GET /r/[slug]` (`loadPublication` `.eq("published", true)`) to execute `notFound()` -> HTTP `404` with `Cache-Control: private, no-store, max-age=0` and `Referrer-Policy: no-referrer`.
- **Browser Print Privacy:** When `settings.pdf === false`, `PublicResumeHeader` hides Save as PDF controls and `r/[slug]/page.tsx:114-131` hides the resume paper in `@media print`, showing `"The owner disabled PDF export for this shared resume."` (note: client CSS restriction only; text visible on screen remains screen-readable by design when published).
- **Account Erasure (`DELETE /api/account`):** Requires fresh `auth_time <= 300s` reauthentication + explicit `{ confirmation: "DELETE" }`, runs `erase_account_data` tombstone + cascading `profiles` deletion, calls `finishFirebaseDeletion`, and wipes client QueryClient/IndexedDB/sessionStorage.

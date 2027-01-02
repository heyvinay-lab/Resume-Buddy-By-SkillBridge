# 03 — Multi-Domain Defensive Audit Plan

## Audit Methodology
1. **Evidence-Only Source Review:** Read route handlers, auth/quota guards, Postgres migrations, state hooks, AI pipelines, exporters, and UI components directly before classifying findings.
2. **Non-Destructive Boundary:** Production (`https://resume-buddy-sand.vercel.app/`), real student accounts, and secret credentials (`.env.local`, `*firebase-adminsdk*.json`) are strictly out of bounds for reads, scans, or mutations.
3. **Domain Partitioning:**
   - **Security, Auth, Privacy & RLS** (`04`, `05`, `06`, `16`)
   - **API Contracts, AI Safety & Import/Export** (`07`, `08`, `09`)
   - **Data Integrity, Persistence, Caching & Recovery** (`10`, `13`, `14`)
   - **UI/UX, Accessibility, Reliability & Dependencies** (`11`, `12`, `15`, `17`)
4. **Red Lawyer Challenge Gate:** Every candidate finding must prove real exploitability or observable correctness/UX/a11y/data-integrity impact (`18-ISSUE-REGISTER.md`) and receive a minimal, reversible TDD fix (`RED` test -> `GREEN` patch -> full regression gate).

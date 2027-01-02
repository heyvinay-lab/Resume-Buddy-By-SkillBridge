# Mobile, Low-Bandwidth & CPU Efficiency

## 1. Network & Data-Saver Awareness

- **Save-Data Prefetch Guard (`src/components/resumes/ResumeDashboard.tsx`)**: Hover-intent (`120ms`) resume prefetch checks `navigator.connection?.saveData` and aborts speculative prefetching when data-saver mode is active.
- **Unauthenticated Mobile Visitor Savings**: Deferring `import("@/lib/firebase/client")` on public pages (`/`, `/help`, `/preview`, `/templates`, `/r/*`) when `!readAuthHint()`, combined with removing the `144,408 B` `@google/genai` leak from client chunks, avoids downloading/parsing unnecessary Auth and GenAI JavaScript on low-end mobile CPUs.
- **Slim Summary Payloads (`GET /api/resumes?view=summary`)**: Continues excluding full resume bodies, job descriptions, and diffs (`SUMMARY_SELECT`), transferring compact card metadata only (`preview_snippet`) while merging publication status in 1 database query.

## 2. Layout & Paint Stability on Small Viewports

- Removing Framer Motion staggered hidden cards (`initial="hidden"`) ensures mobile grids render all cards immediately upon data availability without multi-step compositor animation frames on scrolled viewports.
- Retaining `<WorkspaceHeader />` inside `<AppShell />` while resolving auth avoids jarring full-viewport layout jumps on mobile navigation between workspace tabs.

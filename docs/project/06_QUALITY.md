# Release evidence

| Area | Gate |
|---|---|
| Integrity | Same input manifest across tests and build. Unknown provenance invalidates promotion |
| Persistence | Acknowledged local transaction or server revision backs every saved label. No rollback from late responses |
| AI | No PII in captured synthetic requests. No unsupported accepted claims. Count attempts, parsed responses, valid edits, final applied edits and deterministic changes separately |
| Matching | Report direct, transferable, mismatch and insufficient evidence separately from minimum eligibility. Explain every strict regression |
| Scores | Same revision, inputs and engine version yield the same labeled metrics across surfaces |
| UI and export | Apply [visual checks](08_DESIGN_SYSTEM.md). Compare actual pages, selectable text, reading order and omissions |

A skipped gate remains unverified. A provider success alone establishes transport success. No new product thresholds are approved by this review.

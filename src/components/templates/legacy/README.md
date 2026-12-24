# Inactive Legacy Resume Templates

This directory preserves the original 8 Resume Buddy templates (`portfolio-v1`, `classic-ats`, `modern-professional`, `minimal`, `executive`, `technical`, `student`, `creative`) after replacing the active template registry with the single canonical Portfolio System resume template (`classic`).

Nothing in the active runtime imports files from this directory. Saved database records carrying any legacy `template_id` automatically map to the active `"classic"` renderer without altering stored career data.

## Preserved Files
- `PortfolioV1Template.tsx`
- `ClassicAtsTemplate.tsx`
- `StructuredTemplate.tsx`
- `legacy-registry.ts`

## Restoring a Legacy Template
1. Move the desired template component back into `src/components/templates/`.
2. Re-add its ID to `ACTIVE_TEMPLATE_IDS` in `src/types/resume.ts` and `TEMPLATE_REGISTRY` in `src/components/templates/registry.ts`.
3. Wire its render branch inside `src/components/templates/ResumeRenderer.tsx`.

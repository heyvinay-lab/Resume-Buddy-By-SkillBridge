# 08 — AI Safety, Ingestion & Grounding Audit

## Provider Failover (`src/lib/ai/provider.ts`)
- Calls Gemini (`gemini-3.5-flash-lite`, `22s` timeout, structured `responseSchema`) first; on missing key, network/quota failure, or Zod mismatch, falls back to Groq (`openai/gpt-oss-120b`, `25s` timeout, JSON mode + `formatGeminiSchemaOutline`).
- `formatGeminiSchemaOutline` cleanly unquotes 1-element enums (`strict_master_bank_only`) so Groq output matches `TailorAIResponseSchema`.

## Anti-Hallucination & Prompt-Injection Controls
- `verifyImportedDraft` (`src/lib/ai/verify-import.ts`) checks every extracted name, contact, summary, language, date, `is_current` flag, title, bullet, tag, metadata score/issuer, and URL against the normalized source document (`appearsInSource` / `normalizeImportedUrl`), dropping any hallucinated additions.
- `enforceGroundedTailoring` (`src/lib/ai/verify-tailoring.ts`) restricts `selected_item_ids` strictly to caller-owned `masterById` items, rewrites `original_text` from source records, rejects ungrounded skill tags, enforces `SECTION_CAPS`, and runs `supportedWording` (blocking invented numbers, tools, negation flips, and inflated ownership verbs).
- `POST /api/resumes/[id]/assist` wraps untrusted bullets/JDs in JSON and validates every rewrite with `supportedWording`.

## Findings
- **AUD-AI-001 (P2):**
  1) `OnboardingStudio.tsx:243-250` Beat 2 extraction resets previously entered optional profile fields (`phone`, `location`, `githubUrl`, `linkedinUrl`, `portfolioUrl`, `summary`) to `""` when the imported resume omits them instead of preserving prior input (`|| prev`).
  2) `TailorRequestSchema.job_url` (`src/lib/ai/schemas.ts:454`) validates URL syntax without enforcing `http(s):` protocol restriction (`resumeUrl`).
- *(Verified non-issue during check)* `POST /api/tailor` preserves `volunteer` and `publications` arrays cleanly via `content = { ...original }` (`src/app/api/tailor/route.ts:77-82`) and preserves `social_links` inside `enforceGroundedTailoring` (`src/lib/ai/verify-tailoring.ts:234`).

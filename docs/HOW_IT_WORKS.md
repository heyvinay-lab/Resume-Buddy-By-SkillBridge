# How Resume Buddy works

## Account and data ownership

Firebase supplies identity and token revocation checks. App Router API handlers validate signed ID tokens before using the Supabase server client. Ownership follows the Firebase UID. RLS and database grants deny direct anonymous and authenticated Supabase access to application tables.

Authenticated members sign in with Google (including Google One Tap) or email and password to store a private career profile and independent resumes. Account deletion cascades through application data and resumes, revokes public links, and retries Firebase deletion when a provider call fails.

## Career profile and documents

The career profile maintains reusable facts across 12 sections. Each resume persists a document snapshot with its own editing history, layout settings, and optional job context. Undo and redo operate in an editor session. Saves include the last known revision to prevent overwriting another tab's changes. Import accepts selectable PDFs, Word DOCX files up to 4 MiB, and pasted text. The parser validates sizes and formats, sends the extracted source to the AI provider, and checks extracted facts against that source.

## Templates and sharing

The editor and public view use the same canonical Portfolio Classic A4 renderer. Adjust Smart Auto Fit, Compact Fit, or Manual typography and spacing, switch A4/US Letter paper sizes, and save a selectable PDF from the browser print dialog or download an editable `.docx`. Long content flows cleanly across multi-page A4 print outputs.

A permanent account can publish a fixed version or a live link to an individual draft. The default public projection includes the visible resume and display name. Owners choose additional contact fields. Review free text before publishing because details typed directly into an experience description or summary remain visible. Fixed versions retain the published document until republished. A privacy setting can narrow a fixed snapshot immediately. Republish the latest version to add fields to a fixed snapshot that previously excluded them.

Shares use random tokens. Rotate a link to replace its token, revoke it to discard the token, or unpublish it to temporarily turn it off. Public pages use fresh database reads and default to `noindex`. PDF access controls the built-in export and print view.

## AI review and analysis

Gemini handles structured requests with Groq fallback. Provider attempts are bounded by deadlines, quotas, and Zod output schemas. Tailoring prioritizes the evidence from the selected source. Generated wording is accepted for review only when it preserves the original text apart from supported, narrowly scoped adjustments. Review assisted text and import results before using them.

ATS analysis computes an estimate from the visible document and the supplied job description. It shows its dimensions and matches, reports missing terms as prompts for review, and can give a lower score to an updated resume. Without a job description, the panel reports resume quality using the completeness, format, and readability dimensions.

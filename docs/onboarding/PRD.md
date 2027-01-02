# V1 Intelligent Resume Onboarding — Product Requirements (PRD)

## 1. Objective
Enable first-time students with no existing resume, no prior work experience, limited technical familiarity, and limited English writing confidence to craft a truthful, well-structured, editable first resume through a guided experience, while preserving fast PDF/DOCX/text import and Career Profile reuse for experienced users.

## 2. Three-Stage Onboarding Flow
1. **Welcome**: Concise studio overview (`Career Profile`, `AI Resume Tailoring`, `Export & Share`), realistic illustrative previews (no absolute outcome/speed promises), optional pauseable slide controls, `Get Started`, and `Skip for now`.
2. **Your Details**:
   - **Creation Method Selection**: Equal-weight options for `Build from scratch`, `Upload a resume`, `Paste resume text`, and conditional `Use Career Profile` (rendered only when lightweight metadata confirms usable profile data).
   - **Guided Adaptive Sections** (`Build from scratch`):
     - **About You**: Name, contact fields (Google prefill where empty, editable independently of auth account), Career stage, searchable Target role (aspirational only), Professional goal.
     - **Education**: Multi-entry school/college/diploma/degree forms with grading-scale validation, expected graduation, and editable local institution suggestions.
     - **Skills**: Zero-network local dictionary search, alias normalization (`JS` → `JavaScript` while keeping `Java`/`JavaScript` and `C`/`C++` distinct), role/stage-aware chip suggestions, custom skills, duplicate prevention.
     - **Projects & Experience**: Non-exclusive multi-select path supporting academic/personal/team projects (3 guided contribution prompts + optional evidence links) alongside internships/jobs/freelance/volunteering, plus Beginner Assistance reflection prompts when selecting "No experience yet".
     - **Additional Details**: Compact collapsed accordions for Summary, Certifications, Achievements, Languages, Links, Volunteering, and Publications.
   - **Desktop Split-Screen / Mobile Single-Column**: Real-time `PortfolioClassicTemplate` A4 preview via `<ResumeRenderer>` with `useDeferredValue` and zoom/paper controls on desktop; fullscreen preview modal on mobile.
3. **Review**: Human-readable section summary (`1 skill` vs `3 skills`), factual completeness hints (zero fake ATS percentages), explicit Career Profile merge choice, and idempotent **`Create My Resume →`**.

## 3. V1 Exclusions (Deferred)
Animated mascot/Buddy character, conversational AI chatbot, voice onboarding, gamification, video interviews, portfolio generators, new resume templates, and paid infrastructure are excluded from V1.

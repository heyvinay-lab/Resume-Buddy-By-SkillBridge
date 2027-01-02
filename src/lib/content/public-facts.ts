export interface PublicFaqEntry {
  readonly question: string;
  readonly answer: string;
}

/**
 * Direct answers verified directly against Resume Buddy's implemented behavior.
 * Every FAQ item displayed on `/` is reflected identically in FAQPage JSON-LD.
 */
export const HOME_FAQS: readonly PublicFaqEntry[] = [
  {
    question: "What is Resume Buddy and how does it relate to SkillBridge?",
    answer:
      "Resume Buddy is a career-profile and resume studio developed under SkillBridge. Instead of overwriting one word-processor file before every application, you maintain one structured Career Profile and generate separate tailored resumes for different roles.",
  },
  {
    question: "Can students build a resume without formal work experience?",
    answer:
      "Yes. Your Career Profile includes projects, education, certifications, achievements, coursework-linked skills, languages, and volunteering. The built-in Resume Quality check evaluates structure, clarity, and project evidence fairly without penalizing students for lacking full-time job history.",
  },
  {
    question: "How does job tailoring work, and does it change my original resume?",
    answer:
      "Job tailoring creates a new, independent draft linked to the target job description while leaving your saved Career Profile and base resumes untouched. You see every proposed rewrite side by side with a rationale and choose whether to accept, edit, reject, or undo each change.",
  },
  {
    question: "Does Resume Buddy invent skills, dates, or job history?",
    answer:
      "No. Server-side validation checks AI responses against your Career Profile or source resume text and rejects invented metrics, ungrounded tools, or fabricated employers. If you lack a mandatory qualification for a job, the analyzer displays a requirement gap warning instead of filling it in.",
  },
  {
    question: "What is the difference between ATS Compatibility and Job Match?",
    answer:
      "ATS Compatibility measures document structure, selectable typography, safe margins, chronological clarity, and readable skill lists independently of any job posting. Job Match compares your visible resume content against a pasted job description, and remains hidden when no job description is attached.",
  },
  {
    question: "What personal information is sent to AI providers?",
    answer:
      "When tailoring a resume, editing bullets with Studio writing assistance, or using guided onboarding suggestions, Resume Buddy omits your contact details (full name, email, phone, and profile URLs) and sends only relevant career descriptions and the target job text to Gemini with Groq fallback. Only full-resume import (/create?mode=import) processes your uploaded document text so you can populate contact and experience fields for review.",
  },
  {
    question: "Can I download a selectable-text PDF and revoke shared resume links?",
    answer:
      "Yes. You can export selectable-text A4 or US Letter PDFs via the print engine and verify extraction quality with the built-in PDF text inspector, or download an editable Word (.docx) file. Shared links start off, default to noindex, support hiding phone/email/location/links, and can be rotated or revoked anytime.",
  },
  {
    question: "Do I need to pay or sign up to read guides and preview templates?",
    answer:
      "No. You can inspect the interactive homepage tailoring demo, sample Portfolio Classic A4 preview, writing guides, example scenarios, and help center without signing in. Saving your own Career Profile, importing files, running AI tailoring, and publishing share links require signing in with Google or email and password.",
  },
] as const;

export const PRODUCT_CAPABILITY_MATRIX = [
  {
    capability: "Permanent Career Profile",
    implementedBehavior:
      "Stores 12 sections (personal contact, summary, links, experience, projects, education, skills, certifications, achievements, languages, volunteer work, publications).",
    boundary:
      "Never mutated automatically by role-specific tailoring or manual resume edits.",
  },
  {
    capability: "Document Import",
    implementedBehavior:
      "Accepts selectable-text PDF, Word .docx (up to 4 MiB), or plain text (at least 80 characters).",
    boundary:
      "Legacy .doc files and image-only scanned PDFs without selectable text are rejected cleanly.",
  },
  {
    capability: "Evidence-Checked Tailoring",
    implementedBehavior:
      "Ranks profile items by relevance, asks optional conditional questions, and proposes side-by-side bullet/summary changes via Gemini with Groq fallback.",
    boundary:
      "Cannot create missing work experience or pass employer screening; AI quotas apply per signed-in account.",
  },
  {
    capability: "ATS Compatibility & Job Match",
    implementedBehavior:
      "Separates 7 structural parseability rules (100 pt) and student-fair Resume Quality from mandatory JD requirement matching.",
    boundary:
      "Advisory heuristic check; employer ATS parsers and hiring criteria vary across companies.",
  },
  {
    capability: "A4 / US Letter Export & Sharing",
    implementedBehavior:
      "Renders identical Portfolio Classic layout across editor, preview, Word .docx, and vector print PDF with post-export selectable-text check.",
    boundary:
      "PDF output uses browser print-to-PDF engine; shared links default to noindex and can be revoked anytime.",
  },
] as const;

export const OWNER_VERIFICATION_CHECKLIST = [
  "Confirm legal entity name (SkillBridge organization vs sole creator / registered business), business jurisdiction, and official domain if graduating beyond resume-buddy-sand.vercel.app.",
  "Confirm whether a parent organization relationship (for example LeoArc) should appear publicly on /about and in Schema.org parentOrganization.",
  "Provide and approve the creator/founder's verified name, public role title, short authentic bio, and external professional URLs (GitHub, LinkedIn, personal portfolio) before adding Person / founder markup.",
  "Confirm a dedicated public support inbox address (SUPPORT_EMAIL) monitored for privacy, deletion, and user support inquiries.",
  "Confirm public pricing/free-tier disclosure copy once product tiers stabilize (never mark Offers as permanently Free without owner sign-off).",
  "Have legal counsel review /privacy and /terms drafts against governing jurisdictional laws and Firebase/Supabase/Gemini/Groq data processing agreements.",
  "Decide final AI training crawler policy in robots.txt (whether to permit or disallow training crawlers such as GPTBot / Google-Extended while keeping search/retrieval crawlers enabled).",
] as const;

export const FOUNDER_INTERVIEW_QUESTIONS = [
  "What problem originally inspired you to build Resume Buddy?",
  "What specific frustrations did you run into while maintaining multiple resumes for applications?",
  "Why did you separate a reusable Career Profile from role-specific tailored drafts?",
  "How should Resume Buddy handle AI suggestions without misrepresenting a student's or candidate's real work?",
  "What separates Resume Buddy's document-first workflow from generic AI resume generators?",
] as const;

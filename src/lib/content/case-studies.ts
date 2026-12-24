export interface SyntheticCaseStudy {
  readonly id: string;
  readonly title: string;
  readonly audience: string;
  readonly candidateProfileLabel: string;
  readonly candidateGoal: string;
  readonly startingState: string;
  readonly problem: string;
  readonly workflowSteps: readonly string[];
  readonly changesApplied: readonly {
    readonly section: string;
    readonly before: string;
    readonly after: string;
  }[];
  readonly outcomeAndLimitations: string;
  readonly relatedGuideSlug: string;
}

/**
 * Explicitly synthetic, educational product scenarios designed strictly from
 * verified Resume Buddy workflows (no fabricated user testimonials or metrics).
 */
export const SYNTHETIC_CASE_STUDIES: readonly SyntheticCaseStudy[] = [
  {
    id: "fresher-no-experience",
    title: "College Sophomore Creating a Resume Without Paid Work Experience",
    audience: "First- & second-year college students",
    candidateProfileLabel: "Synthetic Example: Riya Sharma — B.Tech CSE (Year 2)",
    candidateGoal: "Prepare a clear 1-page technical resume for campus coding clubs and early summer internships.",
    startingState:
      "Held scattered notes across Google Docs (class mini-projects, high-school hackathon certificate, GitHub link) with an empty Work Experience block.",
    problem:
      "Generic templates penalized missing full-time experience, while manual Google Doc spacing spilled two lines of Education onto a blank Page 2.",
    workflowSteps: [
      "Entered education, two documented coursework/club projects, tools, and certifications into the permanent Career Profile.",
      "Hid the empty Work Experience heading cleanly instead of padding it with unrelated filler.",
      "Enabled Smart Auto Fit to balance margins and typography onto a single crisp A4 sheet without manual size guessing.",
    ],
    changesApplied: [
      {
        section: "Summary",
        before: "Hardworking student looking for internship to grow skills.",
        after: "Computer Science undergraduate focusing on Python and React fundamentals across two documented coursework and campus-club software builds.",
      },
      {
        section: "Projects",
        before: "Library App — Built in Java for college assignment.",
        after: "Campus Library Catalog CLI (Java, SQLite) — Implemented book checkout validation, overdue query reporting, and unit tests for 120 sample titles.",
      },
    ],
    outcomeAndLimitations:
      "Produced a verified 1-page selectable A4 PDF with balanced student Resume Quality feedback. Limitation: still ineligible for roles requiring prior paid industry internships.",
    relatedGuideSlug: "resume-without-work-experience",
  },
  {
    id: "java-internship-student",
    title: "CS Junior Filtering Multi-Stack History for a Java Backend Internship",
    audience: "Final-year internship applicants",
    candidateProfileLabel: "Synthetic Example: Kabir Verma — Final-Year CS Undergraduate",
    candidateGoal: "Apply to a Spring Boot & PostgreSQL internship without deleting UI/mobile projects permanently.",
    startingState:
      "Permanent Career Profile contained 4 projects (2 React frontend apps, 1 Spring Boot REST service, 1 Java/SQLite coursework tool) plus campus club experience.",
    problem:
      "Submitting an untailored full history buried the Java and SQL work below frontend prototypes and exceeded one A4 page.",
    workflowSteps: [
      "Launched Job Tailoring from the Career Profile and pasted the Java Backend Intern job description.",
      "Ranked Java/SQL entries above frontend items while keeping React skills intact inside the immutable Career Profile.",
      "Accepted concise bullet rewrites highlighting REST validation and database indexing evidence.",
    ],
    changesApplied: [
      {
        section: "Entry Ordering",
        before: "Frontend Portfolio App listed first ahead of backend Java services.",
        after: "Order Tracking REST API (Java, Spring Boot, PostgreSQL) moved to primary Project slot; secondary CSS demo omitted from this draft.",
      },
      {
        section: "Project Bullet",
        before: "Created backend endpoints and connected PostgreSQL database.",
        after: "Built paginated Spring Boot REST endpoints backed by indexed PostgreSQL tables for order status lookups.",
      },
    ],
    outcomeAndLimitations:
      "Created an independent tailored draft aligned with the Java internship posting while keeping the master Career Profile ready for full-stack roles. Limitation: candidate still marks Spring Cloud as an unverified missing preferred skill until studied.",
    relatedGuideSlug: "how-to-write-project-descriptions",
  },
  {
    id: "product-role-tailoring",
    title: "Engineering Student Tailoring for a Technical Product Coordinator Role",
    audience: "Applicants pivoting toward product, ops, or technical coordination",
    candidateProfileLabel: "Synthetic Example: Meera Nair — Engineering Senior",
    candidateGoal: "Emphasize user discovery, documentation, and bug triage from engineering projects for a product role.",
    startingState:
      "Technical resume focused heavily on Webpack optimizations and low-level package configs.",
    problem:
      "Recruiters screening for product coordination could not quickly spot user interviews, feature specs, or cross-team release notes.",
    workflowSteps: [
      "Supplied the Product Operations Coordinator job description in Tailoring Studio.",
      "Reviewed side-by-side diffs shifting bullet openings toward user research, issue triage, and release coordination already evidenced in project logs.",
      "Rejected one suggested rewrite that overstated 'owned product roadmap' since Meera worked inside a 4-person student team.",
    ],
    changesApplied: [
      {
        section: "Project Bullet",
        before: "Refactored form components and fixed validation bugs in TypeScript.",
        after: "Triaged onboarding drop-off reports with 4 student peers and refined multi-step form validation errors.",
      },
    ],
    outcomeAndLimitations:
      "Demonstrates side-by-side human review: factual clarity improved without claiming an unheld Product Manager title. Limitation: candidates without direct product internships may still trail applicants with formal PM internship history.",
    relatedGuideSlug: "how-to-tailor-a-resume",
  },
  {
    id: "mandatory-gap-warning",
    title: "Detecting Mandatory Qualification Gaps Before Applying",
    audience: "Any applicant evaluating stretch or domain-mismatched postings",
    candidateProfileLabel: "Synthetic Example: Rohan Kulkarni — AI/ML & Web Student",
    candidateGoal: "Test tailoring against a US Inbound Voice Support posting requiring 12+ months of paid call-center experience.",
    startingState:
      "Candidate had strong Python, ML, SOP runbook writing, and remote collaboration with US software teams, plus 0 months of inbound voice call-center work.",
    problem:
      "Typical AI resume tools silently fabricate inbound phone experience to boost keyword percentages.",
    workflowSteps: [
      "Ran Job Analysis before generating edits.",
      "Inspected the explicit mandatory gap alert highlighting missing US inbound voice call-center history and non-employment projects separated from paid tenure.",
      "Used follow-up questions conservatively ('No' to inbound voice handling) so the final draft emphasized real US written communication and SOP documentation only.",
    ],
    changesApplied: [
      {
        section: "Diagnostics & Summary",
        before: "100/100 ATS formatting mixed with hidden domain gap risk.",
        after: "ATS Compatibility remained 100/100 while Job Match and Eligibility surfaced Low Fit / Missing Mandatory Requirement warnings transparently.",
      },
    ],
    outcomeAndLimitations:
      "Prevented an inaccurate resume submission and gave the candidate an honest signal to target software/support-engineering roles instead of paid voice-center roles requiring prior call-center tenure.",
    relatedGuideSlug: "how-to-tailor-a-resume",
  },
  {
    id: "pdf-reading-order",
    title: "Fixing Multi-Column PDF Reading Order & Text Selectability",
    audience: "Candidates moving off graphic design tools or image-heavy templates",
    candidateProfileLabel: "Synthetic Example: Daniel Cho — Backend Developer",
    candidateGoal: "Replace a stylized two-column design PDF whose text scrambled into broken fragments on copy-paste.",
    startingState:
      "Imported a visually attractive graphic PDF where right-column skill badges interleaved mid-sentence with left-column job descriptions.",
    problem:
      "Upload parsers misclassified skills inside work history dates, and printed pages cropped bottom contact lines.",
    workflowSteps: [
      "Switched to the canonical Portfolio Classic two-column structure engineered for clean sequential DOM reading order.",
      "Verified exported A4 PDF using Studio's Inspect exported PDF check (/api/validate-pdf) and manual text copy-paste.",
    ],
    changesApplied: [
      {
        section: "Document Stream",
        before: "Interleaved text boxes, vector-outlined headings, zero clickable mailto URI.",
        after: "Logical DOM order (Header -> Summary -> Experience -> Projects -> Education -> Skills), selectable text stream, active links.",
      },
    ],
    outcomeAndLimitations:
      "Eliminated column text interleaving cleanly in A4 and US Letter PDFs. Limitation: users must disable browser-added print headers/footers inside Chrome's Save as PDF dialog for clean outer margins.",
    relatedGuideSlug: "how-to-check-resume-pdf",
  },
  {
    id: "ai-suggestion-review",
    title: "Inspecting & Editing Individual AI Proposals Before Saving",
    audience: "Applicants wanting clear wording improvements without losing their authentic voice",
    candidateProfileLabel: "Synthetic Example: Ananya Das — Data & Analytics Graduate",
    candidateGoal: "Tighten verbose project bullets down from 4 lines to 2 lines so an overflowing draft fits one page.",
    startingState:
      "Draft overflowed Page 1 by 11 lines due to wordy phrasing across two analytics projects.",
    problem:
      "Blindly clicking 'rewrite everything' risks losing exact libraries and personal tone.",
    workflowSteps: [
      "Ran Studio AI Edits with goal set to 'Concise' on visible project bullets.",
      "Accepted concise phrasing where metrics and tools stayed intact, manually edited one summary phrase, and rejected an unnecessary synonym swap.",
    ],
    changesApplied: [
      {
        section: "Project Bullet",
        before: "I was responsible for cleaning CSV datasets and creating visual charts in Matplotlib so stakeholders could view monthly trends cleanly.",
        after: "Cleaned CSV datasets and built Matplotlib monthly trend reports for team review.",
      },
    ],
    outcomeAndLimitations:
      "Reduced total document height back onto 1 crisp A4 page with zero unverified claims added. Limitation: always proofread edited bullets aloud before submitting.",
    relatedGuideSlug: "one-page-vs-two-page-resume",
  },
] as const;

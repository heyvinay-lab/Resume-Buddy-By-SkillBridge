export interface GuideComparisonRow {
  readonly before: string;
  readonly after: string;
  readonly why: string;
}

export interface GuideSection {
  readonly heading: string;
  readonly paragraphs: readonly string[];
  readonly bullets?: readonly string[];
}

export interface ResumeGuide {
  readonly slug: string;
  readonly title: string;
  readonly shortLabel: string;
  readonly audience: string;
  readonly category: "Fundamentals" | "Students & Freshers" | "Tailoring & ATS" | "Formatting & Export";
  readonly datePublished: string;
  readonly dateModified: string;
  readonly readingMinutes: number;
  readonly description: string;
  readonly directAnswer: string;
  readonly steps: readonly string[];
  readonly sections: readonly GuideSection[];
  readonly beforeAfter?: readonly GuideComparisonRow[];
  readonly comparisonTable?: {
    readonly caption: string;
    readonly headers: readonly [string, string, string];
    readonly rows: readonly (readonly [string, string, string])[];
  };
  readonly commonMistakes: readonly string[];
  readonly limitations: readonly string[];
  readonly relatedGuideSlugs: readonly string[];
  readonly relatedExampleId?: string;
  readonly ctaHref: string;
  readonly ctaLabel: string;
}

export const RESUME_GUIDES: readonly ResumeGuide[] = [
  {
    slug: "how-to-write-your-first-resume",
    title: "How to Write Your First Resume Without Guessing",
    shortLabel: "Write your first resume",
    audience: "High school students, college undergraduates, and first-time internship applicants",
    category: "Fundamentals",
    datePublished: "2026-12-22",
    dateModified: "2026-12-22",
    readingMinutes: 6,
    description:
      "A practical guide to organizing education, projects, coursework skills, and volunteering into a clear first resume you can verify and reuse.",
    directAnswer:
      "Start with a plain record of what you have actually built, studied, or organized—education, 2 to 3 technical or academic projects, relevant skills, and any campus or volunteer work. Keep the entire resume on one clean A4 or US Letter page with standard headings, reverse-chronological dates, and selectable text.",
    steps: [
      "Collect raw facts before formatting: degree, institution, expected graduation year, coursework, 2 or 3 concrete projects, tools used, and any part-time or club roles.",
      "Lead with a 2-to-3 sentence summary stating your degree track, primary tools or focus area, and the kind of internship or entry-level role you are applying for.",
      "Write project entries like mini work experience: name the project, list technologies on a single clean line, and explain what you built, what problem it solved, and how you tested or delivered it.",
      "Group technical or domain skills into plain categories (Languages, Frameworks, Tools) and remove any tool you could not answer an introductory question about in an interview.",
      "Export as a selectable-text PDF and read top to bottom on desktop and mobile to verify nothing is clipped, vague, or overstated.",
    ],
    sections: [
      {
        heading: "What goes on a first resume when experience is light",
        paragraphs: [
          "Recruiters reading student or entry-level resumes do not expect five years of full-time job titles. They look for reliable signals of how you learn, execute practical work, and communicate clearly.",
          "Inside Resume Buddy, saving everything once into a 12-section Career Profile lets you include education, projects, certifications, achievements, languages, and volunteering without cramming all of it onto every application.",
        ],
        bullets: [
          "Required: full name, city/state, reachable email, phone, education with dates, and 2–3 substantial projects or activities.",
          "Optional but high value: GitHub or portfolio URL when your repositories have readable READMEs.",
          "Skip: home street address, photo headshots, full high-school course rosters, or self-rated skill progress bars.",
        ],
      },
      {
        heading: "Separating truth from filler phrasing",
        paragraphs: [
          "Generic adjectives ('passionate go-getter', 'proven problem solver') tell a reader nothing they cannot verify in person. Specific nouns and concrete actions ('Built an attendance tracker in React and SQLite for a 45-member student club') carry far more weight.",
        ],
      },
    ],
    beforeAfter: [
      {
        before: "Hardworking computer science student passionate about technology and eager to leverage skills.",
        after: "B.Tech Computer Science student (2027) building TypeScript web apps and PostgreSQL backends across two documented open-source projects.",
        why: "Replaces vague adjectives with degree track, expected year, core tools, and verifiable output.",
      },
      {
        before: "Made a website for a college project with friends.",
        after: "Co-built a campus event registration portal using Next.js and Supabase auth, cutting duplicate spreadsheet signups across 3 club events.",
        why: "Clarifies your actual contribution, stack, and practical result without fabricating fake percentages.",
      },
    ],
    commonMistakes: [
      "Overwriting your only resume file each week until older project details are lost.",
      "Copying bullet templates word-for-word without matching the tools you actually used.",
      "Exporting a Canva or image screenshot where applicant tracking systems cannot select text.",
    ],
    limitations: [
      "Even the cleanest first-year resume will still face hard filters when a job requires 2+ years of paid experience.",
      "If a link on your resume points to an empty GitHub profile or broken demo URL, remove the link until the project is ready for inspection.",
    ],
    relatedGuideSlugs: ["resume-without-work-experience", "how-to-write-project-descriptions", "how-to-check-resume-pdf"],
    relatedExampleId: "fresher-no-experience",
    ctaHref: "/create",
    ctaLabel: "Build your Career Profile",
  },
  {
    slug: "resume-without-work-experience",
    title: "How to Build a Strong Resume With No Work Experience",
    shortLabel: "No work experience",
    audience: "Students, recent graduates, and career beginners with zero paid employment history",
    category: "Students & Freshers",
    datePublished: "2026-12-22",
    dateModified: "2026-12-22",
    readingMinutes: 6,
    description:
      "How to use class projects, personal builds, lab coursework, competitions, and volunteer coordination to demonstrate readiness without fabricating job titles.",
    directAnswer:
      "Treat academic projects, capstones, open-source contributions, hackathons, and student-club responsibilities as primary evidence. Never pad the Professional Experience section with vague coursework labels or unverified internships; instead, move Projects directly below Education or Summary.",
    steps: [
      "Hide or omit an empty Work Experience heading rather than leaving 'None' or repeating school labs as paid jobs.",
      "Document 3 varied projects covering core fundamentals, user-facing interfaces, or data/system problem solving.",
      "Quantify only what you directly observed—team size, dataset count, response behavior, or club event turnout—never invent revenue or user figures.",
      "List relevant labs, certifications, and language proficiencies only where they connect to the roles you target.",
    ],
    sections: [
      {
        heading: "Why missing work history does not mean failing document quality",
        paragraphs: [
          "Many online checkers subtract arbitrary points if the word 'Experience' has fewer than three jobs. Resume Buddy's student-fair Resume Quality model explicitly rewards strong documented projects, clear education chronology, readable skill tokens, and complete contact structure when formal employment is empty.",
        ],
      },
      {
        heading: "What reviewers look for instead of job titles",
        paragraphs: [
          "Hiring managers screening internship applicants check three things quickly: can you finish something non-trivial, can you explain trade-offs clearly in plain English, and do your claimed tools match what appears in your project bullets?",
        ],
        bullets: [
          "Ownership clarity: state what part you built on team projects.",
          "Verification trail: include working repository or live portfolio links only when maintained.",
          "Honest dates: include semester or month-year ranges for projects and degrees.",
        ],
      },
    ],
    beforeAfter: [
      {
        before: "Capstone Project | College | 2025 — Built machine learning system using Python.",
        after: "Document Defect Classifier (Team of 3) | Python, PyTorch | 2025 — Trained validation pipeline on 1,200 labeled images and documented evaluation edge cases.",
        why: "Shows scope, collaboration, real dataset count, and engineering discipline.",
      },
    ],
    commonMistakes: [
      "Inventing 'Software Engineer' freelance titles for one-week class assignments.",
      "Listing 35 buzzword skills at the top while mentioning only 3 in your project bullets.",
    ],
    limitations: [
      "For roles with strict legal or client-mandated work experience minimums (e.g., 1+ year paid inbound voice support), projects show transferable discipline but will not replace required paid tenure.",
    ],
    relatedGuideSlugs: ["how-to-write-your-first-resume", "how-to-write-project-descriptions", "how-to-tailor-a-resume"],
    relatedExampleId: "fresher-no-experience",
    ctaHref: "/resume-examples",
    ctaLabel: "See student no-experience example",
  },
  {
    slug: "ats-friendly-resume",
    title: "What Makes a Resume Truly ATS-Friendly (Without Gimmicks)",
    shortLabel: "ATS-friendly resume",
    audience: "Job applicants applying through online application portals and recruiter databases",
    category: "Tailoring & ATS",
    datePublished: "2026-12-22",
    dateModified: "2026-12-22",
    readingMinutes: 7,
    description:
      "Plain engineering facts on how applicant tracking systems extract text, headings, dates, and skills—and why 'beat the ATS' tricks backfire.",
    directAnswer:
      "An ATS-friendly resume simply lets automated software and human recruiters extract your text accurately in the right reading order. Use selectable text (never flattened images), standard section names, clear month/year date formats, explicit plain-text links, and truthful keywords aligned with real experience.",
    steps: [
      "Use recognizable headings ('Professional Summary', 'Experience', 'Projects', 'Education', 'Technical Skills') so parsers classify each block accurately.",
      "Inspect PDF text extraction before submitting by copying and pasting your exported PDF into a plain-text editor—or using Resume Buddy's Inspect exported PDF check.",
      "Avoid putting dates inside floating shapes, SVG graphics, or visual skill-bar charts that disappear during text extraction.",
      "Separate document parseability ('ATS Compatibility') from role fit ('Job Match'): a clean 100/100 formatted PDF still needs matching domain skills to advance in screening.",
    ],
    sections: [
      {
        heading: "Myths vs verified parser behavior",
        paragraphs: [
          "Job seekers are often told two false extremes: either every two-column layout automatically fails all ATS systems, or stuffing hidden white-font keywords guarantees interviews. Both claims mislead candidates.",
          "Modern parsers read PDF content streams in DOM / visual text order. What actually breaks parsing is flattened raster export, unreadable ligatures/fonts, interleaved table cells where columns scramble across lines, and missing contact metadata inside headers/footers.",
        ],
      },
      {
        heading: "Why ATS scores and Job Match scores must stay separate",
        paragraphs: [
          "Combining formatting health and job keyword overlap into a single number hides the real fix. If your resume has clean margins and selectable text but applies a software resume to an inbound customer support posting, formatting is fine while domain eligibility is the blocker.",
        ],
      },
    ],
    comparisonTable: {
      caption: "Document ATS Compatibility vs Role Job Match",
      headers: ["Signal", "What It Checks", "How to Improve It"],
      rows: [
        [
          "ATS Compatibility",
          "Selectable text stream, valid margins, consistent date ranges, standard section names, valid links.",
          "Export clean vector PDF, keep margins 12–20 mm, fix truncated headers or non-selectable PDFs.",
        ],
        [
          "Job Match",
          "Overlap with job description requirements, core tools, domain tenure, and mandatory constraints.",
          "Surface genuinely relevant projects or coursework terms; skip roles whose mandatory prerequisites you do not meet.",
        ],
        [
          "ATS Screening Outcome",
          "Recruiter knockout questions, custom company rubrics, and applicant pool competition.",
          "Cannot be guaranteed by any software; answer screening prompts accurately and apply where qualifications fit.",
        ],
      ],
    },
    commonMistakes: [
      "Hiding white text or keyword blocks in headers (recruiters see raw extracted text in ATS profiles).",
      "Saving PDFs via screenshots or Print-as-Image workflows.",
      "Assuming a high formatting score overrides missing mandatory job requirements.",
    ],
    limitations: [
      "Different employers configure different third-party ATS platforms (Greenhouse, Lever, Workday, iCIMS). No external tool has private access to an employer's internal scoring weights or knockout rules.",
    ],
    relatedGuideSlugs: ["how-to-check-resume-pdf", "how-to-tailor-a-resume", "one-page-vs-two-page-resume"],
    relatedExampleId: "pdf-reading-order",
    ctaHref: "/preview",
    ctaLabel: "Inspect Portfolio Classic A4 layout",
  },
  {
    slug: "how-to-tailor-a-resume",
    title: "How to Tailor a Resume to a Job Description Truthfully",
    shortLabel: "Tailor a resume",
    audience: "Candidates applying to multiple specialized roles or internships from a single skill base",
    category: "Tailoring & ATS",
    datePublished: "2026-12-22",
    dateModified: "2026-12-22",
    readingMinutes: 7,
    description:
      "A step-by-step method to adjust emphasis, project selection, and summary terminology for a specific posting without exaggerating your background.",
    directAnswer:
      "Tailoring means selecting the most relevant facts you already have and phrasing them using the role's clearer vocabulary—never inventing tools, experience years, or job titles. Keep one permanent master Career Profile and generate each job application as its own independent draft.",
    steps: [
      "Read the job posting and separate mandatory prerequisites (years, location/shift, core stack, degree) from preferred nice-to-haves.",
      "Check honestly whether you meet mandatory filters before spending an hour editing wording.",
      "Reorder projects and experience so the most role-relevant work sits in the top third of Page 1.",
      "Replace generic internal labels with recognizable equivalents only when accurate (for example explaining an internal runbook you wrote as troubleshooting SOP documentation).",
      "Compare proposed changes side by side with your base profile so nothing silently drops an important credential or stretches your role level.",
    ],
    sections: [
      {
        heading: "What good tailoring actually changes",
        paragraphs: [
          "Good tailoring changes emphasis, ordering, and clarity—not facts. For a Java backend internship, your backend API and PostgreSQL project should appear above a minor CSS landing-page project. For a product coordination role, highlighting user testing and specification docs makes sense while omitting low-level CUDA kernel details.",
        ],
      },
      {
        heading: "How Resume Buddy's diff review prevents overclaiming",
        paragraphs: [
          "Inside Resume Buddy, AI tailoring strips your personal contact details before sending your Career Profile items and target job text to the model. Returned edits are validated server-side against your original evidence and displayed inside a diff workspace where you can accept, tweak, reject, or undo every suggestion.",
        ],
      },
    ],
    beforeAfter: [
      {
        before: "Wrote documentation for software projects and talked to clients.",
        after: "Authored internal troubleshooting runbooks and handled written workflow updates with US clients across 4 project accounts.",
        why: "Highlights exact communication and documentation evidence matching support/operations roles while staying 100% factual.",
      },
    ],
    commonMistakes: [
      "Overwriting your master resume and losing specialized bullets needed for next week's different role.",
      "Letting an AI rewriter upgrade 'assisted with testing' into 'owned QA architecture'.",
      "Ignoring mandatory location, language, or paid-experience warnings.",
    ],
    limitations: [
      "Tailoring cannot bridge fundamental domain or license mismatches (for instance, turning CS software projects into licensed clinical or multi-year enterprise sales experience).",
    ],
    relatedGuideSlugs: ["ats-friendly-resume", "how-to-write-project-descriptions", "resume-without-work-experience"],
    relatedExampleId: "mandatory-gap-warning",
    ctaHref: "/how-it-works",
    ctaLabel: "Read how tailoring guards facts",
  },
  {
    slug: "how-to-write-project-descriptions",
    title: "How to Write Resume Project Descriptions That Recruiters Read",
    shortLabel: "Project descriptions",
    audience: "Engineering students, bootcamp graduates, designers, and portfolio builders",
    category: "Students & Freshers",
    datePublished: "2026-12-22",
    dateModified: "2026-12-22",
    readingMinutes: 5,
    description:
      "Turn vague two-line class assignment notes into concrete, technical, scannable project bullets that show problem, build, and verification.",
    directAnswer:
      "Structure each project with a clear title, a short role or context label, a concise technology stack line, and 2 to 3 crisp bullets covering: (1) the problem and core architecture you built, (2) a specific technical challenge or user flow, and (3) how you tested, measured, or delivered it.",
    steps: [
      "Name the project descriptively instead of just 'Final Year Project' (e.g., 'SwipePix — Offline Android Media Organizer').",
      "Put stack tags cleanly on one subtitle or tag line so bullets stay focused on action rather than repeating tool lists.",
      "Keep each bullet between 1 and 2 lines on A4 (roughly 14–24 words) starting with a direct verb ('Built', 'Engineered', 'Reduced', 'Validated').",
      "Attach only working links (live app or documented GitHub repository), never local localhost URLs or private test sheets.",
    ],
    sections: [
      {
        heading: "Three-bullet structure for Page 1 density",
        paragraphs: [
          "Long six-bullet walls push important education or skills onto Page 2. Two or three tightly scoped bullets per project give technical screeners plenty to ask about in an interview while fitting cleanly inside a one-page A4 sheet.",
        ],
      },
    ],
    beforeAfter: [
      {
        before: "Resume App — Used React and Gemini AI to make resumes better and deployed on Vercel.",
        after: "Built side-by-side diff studio validating structured AI outputs against original Career Profile bullets with Zod before saving.",
        why: "Describes real engineering safeguards and user value rather than a bare tech shopping list.",
      },
    ],
    commonMistakes: [
      "Listing unverified speed/revenue percentages ('99.9% faster', 'increased sales 400%') for student homework.",
      "Using passive openings like 'Responsible for creating frontend...' or 'Was tasked with coding...'.",
    ],
    limitations: [
      "Course projects carry more credibility when backed by clean commit history or live reproducible screenshots during technical interviews.",
    ],
    relatedGuideSlugs: ["resume-without-work-experience", "how-to-tailor-a-resume", "one-page-vs-two-page-resume"],
    relatedExampleId: "java-internship-student",
    ctaHref: "/resume-examples",
    ctaLabel: "Browse Java & Product project examples",
  },
  {
    slug: "resume-vs-cv",
    title: "Resume vs CV: Which Format Do Internships and Jobs Expect?",
    shortLabel: "Resume vs CV",
    audience: "Students, academic researchers, and international job applicants",
    category: "Fundamentals",
    datePublished: "2026-12-22",
    dateModified: "2026-12-22",
    readingMinutes: 5,
    description:
      "Clear regional and purpose differences between a concise role-tailored resume and a comprehensive academic or European CV.",
    directAnswer:
      "In North America and India for industry jobs and internships, a resume is a concise 1-to-2 page role-focused document highlighting relevant work, projects, and skills, while a CV is a longer multi-page academic record of publications, research grants, and teaching. In the UK and parts of Europe, 'CV' often refers to a standard 1–2 page job application resume on A4 paper.",
    steps: [
      "Check the region and application sector first: industry tech/business roles almost always want a 1–2 page role-focused resume.",
      "Keep all research papers, patents, and long volunteer histories inside your permanent Career Profile even when your industry resume shows only the top highlights.",
      "Choose A4 paper outside the US/Canada and US Letter for North American applications before exporting PDF.",
    ],
    sections: [
      {
        heading: "Maintaining both from one Career Profile",
        paragraphs: [
          "Because Resume Buddy separates your 12-section Career Profile (including Publications, Certifications, Volunteer work, and Achievements) from each generated draft, you can generate both a concise 1-page industry internship resume and a fuller research-oriented draft from one source.",
        ],
      },
    ],
    comparisonTable: {
      caption: "Resume vs Academic CV Comparison",
      headers: ["Attribute", "Industry Resume", "Academic / Research CV"],
      rows: [
        ["Typical length", "1 page (students/early career) or 2 pages", "Unbounded (often 3+ pages with publications)"],
        ["Selection strategy", "Tailored to the specific target role", "Comprehensive record of scholarly output"],
        ["Common sections", "Summary, Experience, Projects, Skills, Education", "Education, Publications, Research Grants, Teaching, Talks"],
        ["Paper size default", "A4 internationally; US Letter in US/Canada", "Matches host university or grant body requirement"],
      ],
    },
    commonMistakes: [
      "Submitting a 5-page full life catalog to a campus internship portal expecting a 1-page resume.",
      "Using US Letter margins on European A4 uploads without checking page breaks.",
    ],
    limitations: [
      "Academic fellowships and medical residency portals often specify proprietary CV templates or structured web forms rather than free-form uploads.",
    ],
    relatedGuideSlugs: ["one-page-vs-two-page-resume", "how-to-write-your-first-resume", "how-to-check-resume-pdf"],
    ctaHref: "/preview",
    ctaLabel: "Compare A4 and US Letter in preview",
  },
  {
    slug: "one-page-vs-two-page-resume",
    title: "One-Page vs Two-Page Resume: When to Fit and When to Flow",
    shortLabel: "1-page vs 2-page",
    audience: "Undergraduates, graduates, and experienced professionals weighing page count",
    category: "Formatting & Export",
    datePublished: "2026-12-22",
    dateModified: "2026-12-22",
    readingMinutes: 5,
    description:
      "How to decide cleanly between one tight A4 page and a multi-page layout without shrinking fonts below readable bounds.",
    directAnswer:
      "Students, fresh graduates, and candidates with under 5 years of direct work history should usually aim for one balanced page. Candidates with deeper full-time leadership, multiple domain roles, or required publications should let content flow naturally onto a second page rather than cramping body text below 9.5–10 pt.",
    steps: [
      "Start in Smart Auto Fit mode so typography and whitespace balance naturally across 93–98% of Page 1 without manual slider guesswork.",
      "If content spills by just a few lines onto Page 2, try Compact Fit or trim redundant wording before dropping font sizes awkwardly small.",
      "If you genuinely fill 1.5+ pages with relevant experience, embrace a 2-page layout with clean entry splits rather than creating an unreadable dense wall.",
    ],
    sections: [
      {
        heading: "Why cramming breaks readability and ATS confidence",
        paragraphs: [
          "Shrinking text to 7.5 pt with 6 mm margins just to force ten years of history onto one sheet makes human review exhausting and risks edge clipping on different printer drivers.",
          "Resume Buddy's Smart Auto Fit solver adjusts typography and spacing strictly within readable typographic ceilings (12–20 mm vertical margins, structured line-height bounds) and flows cleanly to Page 2 with clear entry continuation labels when genuine volume exceeds Page 1.",
        ],
      },
    ],
    commonMistakes: [
      "Submitting a Page 2 containing only two orphan education lines or a links list.",
      "Using CSS zoom scaling instead of genuine pagination and margins.",
    ],
    limitations: [
      "Some campus placement cells strictly enforce a hard 1-page maximum rule regardless of candidate experience—always follow stated recruiter instructions first.",
    ],
    relatedGuideSlugs: ["ats-friendly-resume", "how-to-check-resume-pdf", "how-to-tailor-a-resume"],
    ctaHref: "/how-it-works",
    ctaLabel: "Explore Smart Auto Fit formatting",
  },
  {
    slug: "how-to-check-resume-pdf",
    title: "How to Check Your Exported Resume PDF Before Submitting",
    shortLabel: "Check your resume PDF",
    audience: "Any applicant about to upload a PDF to a job portal or email a recruiter",
    category: "Formatting & Export",
    datePublished: "2026-12-22",
    dateModified: "2026-12-22",
    readingMinutes: 5,
    description:
      "A 60-second pre-flight checklist covering text selectability, column reading order, clickable URLs, margins, and unintentional metadata.",
    directAnswer:
      "Never judge a PDF strictly by how it looks as an image. Select all text with Ctrl+A/Cmd+A and paste into a plain-text file to confirm every heading, job title, and skill tag copies cleanly in logical reading order, test every hyperlink/QR destination, and verify exact page count.",
    steps: [
      "Open the exported PDF and try highlighting your name, bullets, and dates with your cursor—if nothing highlights, it is an image-only PDF.",
      "Copy and paste the extracted text into Notepad/TextEdit and verify headings appear before their sections cleanly without scrambling two columns together.",
      "Click every URL, mailto link, and portfolio anchor to confirm targets open the intended HTTPS pages.",
      "Check paper margins and ensure no browser headers/footers ('localhost', page numbers, timestamps) appear across top or bottom edges.",
    ],
    sections: [
      {
        heading: "How Resume Buddy validates exported PDFs",
        paragraphs: [
          "Inside Resume Studio, the ATS & Document Health panel lets you run an automated text-layer check (`/api/validate-pdf`) on the actual exported document, inspecting extracted visible characters, image coverage ratio, ligature corruption, reading order across two columns, and clickable link annotations.",
        ],
      },
    ],
    commonMistakes: [
      "Forgetting to uncheck 'Headers and footers' in Chrome's Save as PDF print dialog.",
      "Attaching a 2-page PDF where Page 2 is completely blank because of oversized trailing padding.",
    ],
    limitations: [
      "Client-side print-to-PDF dialogs still depend on browser print configuration; unchecking browser headers/footers and enabling background graphics guarantees clean edges.",
    ],
    relatedGuideSlugs: ["ats-friendly-resume", "one-page-vs-two-page-resume", "how-to-write-your-first-resume"],
    relatedExampleId: "pdf-reading-order",
    ctaHref: "/preview",
    ctaLabel: "Test Sample PDF & DOCX export",
  },
] as const;

export function findGuideBySlug(slug: string): ResumeGuide | undefined {
  return RESUME_GUIDES.find((guide) => guide.slug === slug);
}

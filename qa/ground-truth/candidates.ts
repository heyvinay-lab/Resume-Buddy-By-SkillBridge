import type { MasterBankItem, Profile, TailoredResumeContent } from "@/types/resume";

export interface SyntheticCandidate {
  id: string;
  label: string;
  domain: string;
  archetype: string;
  expectedTotalElapsedMonths: number;
  expectedHasIncompleteDates?: boolean;
  expectedHasInvertedDates?: boolean;
  expectedHasFutureDates?: boolean;
  profile: Profile;
  items: MasterBankItem[];
  content: TailoredResumeContent;
}

const TS = "2026-01-15T10:00:00.000Z";

function makeProfile(id: string, name: string, email: string, overrides: Partial<Profile> = {}): Profile {
  return {
    id,
    email,
    full_name: name,
    phone: "+1-555-0100",
    location: "Austin, TX",
    linkedin_url: `https://linkedin.com/in/${id}`,
    github_url: null,
    portfolio_url: null,
    summary: "",
    languages: [{ name: "English", proficiency: "Fluent" }],
    is_guest: false,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

function makeItem(
  userId: string,
  id: string,
  item_type: MasterBankItem["item_type"],
  title: string,
  overrides: Partial<MasterBankItem> = {}
): MasterBankItem {
  return {
    id,
    user_id: userId,
    item_type,
    title,
    subtitle: null,
    location: null,
    start_date: null,
    end_date: null,
    is_current: false,
    bullets: [],
    tags: [],
    metadata: {},
    sort_order: 0,
    created_at: TS,
    updated_at: TS,
    ...overrides,
  };
}

function buildContent(profile: Profile, items: MasterBankItem[]): TailoredResumeContent {
  return {
    contact: {
      full_name: profile.full_name,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      linkedin_url: profile.linkedin_url,
      github_url: profile.github_url,
      portfolio_url: profile.portfolio_url,
      social_links: profile.social_links,
    },
    qr_target_url: profile.portfolio_url ?? profile.linkedin_url ?? null,
    summary: profile.summary ?? "",
    experience: items.filter((i) => i.item_type === "experience"),
    projects: items.filter((i) => i.item_type === "project"),
    education: items.filter((i) => i.item_type === "education"),
    skills: items.filter((i) => i.item_type === "skill"),
    certifications: items.filter((i) => i.item_type === "certification"),
    achievements: items.filter((i) => i.item_type === "achievement"),
    languages: profile.languages,
    volunteer: items.filter((i) => i.item_type === "volunteer"),
    publications: items.filter((i) => i.item_type === "publication"),
  };
}

function buildCandidate(spec: {
  id: string;
  label: string;
  domain: string;
  archetype: string;
  expectedTotalElapsedMonths: number;
  expectedHasIncompleteDates?: boolean;
  expectedHasInvertedDates?: boolean;
  expectedHasFutureDates?: boolean;
  name: string;
  email: string;
  summary: string;
  profileOverrides?: Partial<Profile>;
  items: Omit<MasterBankItem, "user_id" | "created_at" | "updated_at">[];
}): SyntheticCandidate {
  const profile = makeProfile(spec.id, spec.name, spec.email, {
    summary: spec.summary,
    ...spec.profileOverrides,
  });
  const items = spec.items.map((item, idx) => ({
    ...item,
    user_id: spec.id,
    sort_order: item.sort_order ?? idx,
    created_at: TS,
    updated_at: TS,
  }));
  return {
    id: spec.id,
    label: spec.label,
    domain: spec.domain,
    archetype: spec.archetype,
    expectedTotalElapsedMonths: spec.expectedTotalElapsedMonths,
    expectedHasIncompleteDates: spec.expectedHasIncompleteDates,
    expectedHasInvertedDates: spec.expectedHasInvertedDates,
    expectedHasFutureDates: spec.expectedHasFutureDates,
    profile,
    items,
    content: buildContent(profile, items),
  };
}

export const SYNTHETIC_CANDIDATES: SyntheticCandidate[] = [
  buildCandidate({
    id: "cand-01",
    label: "Final-Year B.Tech CS Student",
    domain: "Software Engineering",
    archetype: "final_year_student",
    expectedTotalElapsedMonths: 3, // 3-month internship
    name: "Aarav Verma",
    email: "aarav.verma@synthetic.example",
    summary: "B.Tech Computer Science student (2027) building Android apps in Kotlin and web apps in TypeScript and Next.js.",
    profileOverrides: {
      location: "Kolkata, India",
      github_url: "https://github.com/aarav-synth",
      portfolio_url: "https://aarav.synthetic.example",
    },
    items: [
      makeItem("cand-01", "01-exp-1", "experience", "Software Engineering Intern", {
        subtitle: "NovaCloud Systems",
        start_date: "May 2025",
        end_date: "Jul 2025",
        bullets: ["Built REST endpoints in Node.js and PostgreSQL serving internal dashboards."],
      }),
      makeItem("cand-01", "01-proj-1", "project", "CampusConnect Android App", {
        subtitle: "Independent Project",
        bullets: ["Built offline-first Kotlin and Jetpack Compose app with local SQLite caching."],
        tags: ["Kotlin", "Jetpack Compose", "TypeScript", "Next.js", "PostgreSQL"],
      }),
      makeItem("cand-01", "01-edu-1", "education", "B.Tech in Computer Science", {
        subtitle: "Horizon Institute of Technology",
        end_date: "2027",
        metadata: { gpa_or_score: "8.1/10" },
      }),
      makeItem("cand-01", "01-sk-1", "skill", "Programming Languages", {
        tags: ["Kotlin", "TypeScript", "Java", "SQL", "Agile Methodologies"],
      }),
      makeItem("cand-01", "01-cert-1", "certification", "Kushal Yuva Program", {
        subtitle: "State Skill Mission",
        end_date: "2024",
      }),
    ],
  }),

  buildCandidate({
    id: "cand-02",
    label: "Fresh Non-Tech Graduate (BBA)",
    domain: "Operations / Entry-Level",
    archetype: "fresh_non_tech_grad",
    expectedTotalElapsedMonths: 2,
    name: "Priya Nair",
    email: "priya.nair@synthetic.example",
    summary: "Recent BBA graduate experienced in customer communication, spreadsheet reporting, and campus event coordination.",
    items: [
      makeItem("cand-02", "02-exp-1", "experience", "Operations Intern", {
        subtitle: "GreenLeaf Retail",
        start_date: "Jun 2025",
        end_date: "Jul 2025",
        bullets: ["Coordinated daily vendor schedules and updated inventory records in Excel."],
      }),
      makeItem("cand-02", "02-edu-1", "education", "Bachelor of Business Administration", {
        subtitle: "City Commerce College",
        end_date: "2025",
      }),
      makeItem("cand-02", "02-sk-1", "skill", "Office & Communication", {
        tags: ["Excel", "Documentation", "Client Communication"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-03",
    label: "Career Switcher (Teacher to UX)",
    domain: "Design / Education",
    archetype: "career_switcher",
    expectedTotalElapsedMonths: 48,
    name: "Elena Rostova",
    email: "elena.rostova@synthetic.example",
    summary: "Curriculum educator with 4 years of classroom facilitation transitioning into UX research and product usability.",
    items: [
      makeItem("cand-03", "03-exp-1", "experience", "Lead STEM Instructor", {
        subtitle: "Oakridge Academy",
        start_date: "Jan 2021",
        end_date: "Dec 2024",
        bullets: ["Conducted 120+ student feedback interviews and redesigned lesson workflows for accessibility."],
      }),
      makeItem("cand-03", "03-proj-1", "project", "Student Portal Redesign Case Study", {
        subtitle: "UX Portfolio Project",
        bullets: ["Ran usability tests in Figma with 15 participants and documented information architecture."],
      }),
      makeItem("cand-03", "03-cert-1", "certification", "UX Design Certificate", {
        subtitle: "Coursera",
        end_date: "2025",
      }),
      makeItem("cand-03", "03-edu-1", "education", "B.A. Education", {
        subtitle: "State University",
        end_date: "2020",
      }),
      makeItem("cand-03", "03-sk-1", "skill", "UX Research", {
        tags: ["Figma", "User Research", "Usability Testing", "Accessibility"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-04",
    label: "Mid-Level Backend Java Engineer",
    domain: "Backend Engineering",
    archetype: "mid_backend_engineer",
    expectedTotalElapsedMonths: 42, // Jan 2022 - Jun 2025 (42 months)
    name: "Rohan Kulkarni",
    email: "rohan.kulkarni@synthetic.example",
    summary: "Backend engineer with 3.5 years of experience building Java Spring Boot microservices and PostgreSQL pipelines.",
    items: [
      makeItem("cand-04", "04-exp-1", "experience", "Backend Software Engineer", {
        subtitle: "FinStack Labs",
        start_date: "Jul 2023",
        end_date: "Jun 2025",
        bullets: [
          "Developed Java 17 and Spring Boot payment APIs handling 40k daily requests with PostgreSQL and Docker.",
          "Optimized SQL indexing to reduce p95 checkout query latency by 38%.",
        ],
        tags: ["Java", "Spring Boot", "PostgreSQL", "Docker", "REST APIs"],
      }),
      makeItem("cand-04", "04-exp-2", "experience", "Junior Java Developer", {
        subtitle: "CoreBridge Tech",
        start_date: "Jan 2022",
        end_date: "Jun 2023",
        bullets: ["Maintained Spring MVC services and wrote JUnit integration test suites."],
        tags: ["Java", "SQL", "Git"],
      }),
      makeItem("cand-04", "04-edu-1", "education", "B.E. Computer Engineering", {
        subtitle: "Pune Institute of Engineering",
        end_date: "2021",
      }),
      makeItem("cand-04", "04-sk-1", "skill", "Backend Stack", {
        tags: ["Java", "Spring Boot", "PostgreSQL", "Docker", "REST APIs", "Git"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-05",
    label: "Senior Distributed Systems Architect",
    domain: "Distributed Systems / Platform",
    archetype: "senior_architect",
    expectedTotalElapsedMonths: 96, // Jan 2018 - Dec 2025 (96 months)
    name: "Marcus Vance",
    email: "marcus.vance@synthetic.example",
    summary: "Principal-track platform engineer with 8 years designing high-throughput Go, Kubernetes, Kafka, and AWS infrastructure.",
    items: [
      makeItem("cand-05", "05-exp-1", "experience", "Staff Platform Engineer", {
        subtitle: "CloudScale Inc",
        start_date: "Jan 2021",
        end_date: "Dec 2025",
        bullets: ["Architected multi-region Kubernetes clusters on AWS managing 200+ microservices via Terraform."],
      }),
      makeItem("cand-05", "05-exp-2", "experience", "Senior Systems Engineer", {
        subtitle: "StreamGrid",
        start_date: "Jan 2018",
        end_date: "Dec 2020",
        bullets: ["Built event-driven Go and Kafka ingestion pipelines processing 1M events/min."],
      }),
      makeItem("cand-05", "05-edu-1", "education", "M.S. Computer Science", {
        subtitle: "Georgia Tech",
        end_date: "2017",
      }),
      makeItem("cand-05", "05-sk-1", "skill", "Platform & Cloud", {
        tags: ["Go", "Kubernetes", "Terraform", "AWS", "Kafka", "Docker", "CI/CD", "Linux"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-06",
    label: "US Voice BPO Senior Associate",
    domain: "Voice BPO / Support",
    archetype: "voice_bpo_associate",
    expectedTotalElapsedMonths: 38, // Jan 2022 - Feb 2025
    name: "Sana Sheikh",
    email: "sana.sheikh@synthetic.example",
    summary: "US Healthcare Voice BPO Specialist with 3+ years handling inbound calls, CSAT 94%, Zendesk tickets, and night shifts.",
    items: [
      makeItem("cand-06", "06-exp-1", "experience", "Senior Inbound Voice Associate", {
        subtitle: "CareLine Global BPO",
        start_date: "Jan 2022",
        end_date: "Feb 2025",
        bullets: [
          "Handled 65+ inbound US customer calls per night shift with 94% CSAT and zero compliance escalations.",
          "Updated caller records and SLA resolution notes accurately in Zendesk CRM.",
        ],
      }),
      makeItem("cand-06", "06-edu-1", "education", "B.Com", {
        subtitle: "Mumbai University",
        end_date: "2021",
      }),
      makeItem("cand-06", "06-sk-1", "skill", "Support Tools", {
        tags: ["Zendesk", "CRM", "Inbound Voice", "Customer Support", "MS Office"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-07",
    label: "Freight Dispatcher & US Logistics",
    domain: "Logistics / Supply Chain",
    archetype: "freight_dispatcher",
    expectedTotalElapsedMonths: 48,
    name: "Devon Brooks",
    email: "devon.brooks@synthetic.example",
    summary: "US Logistics Dispatcher with 4 years coordinating FTL carriers, ELD tracking, TMS load boards, and broker negotiations.",
    items: [
      makeItem("cand-07", "07-exp-1", "experience", "Lead Freight Dispatcher", {
        subtitle: "Midwest Haulage Group",
        start_date: "Mar 2021",
        end_date: "Feb 2025",
        bullets: ["Dispatched 35 trucks weekly via McLeod TMS, managed DAT load boards, and resolved detention claims."],
      }),
      makeItem("cand-07", "07-edu-1", "education", "Associate Degree in Logistics", {
        subtitle: "Columbus Community College",
        end_date: "2020",
      }),
      makeItem("cand-07", "07-sk-1", "skill", "Logistics Systems", {
        tags: ["TMS", "Carrier Dispatch", "Load Boards", "ELD", "Excel"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-08",
    label: "Registered ICU Nurse",
    domain: "Healthcare / Nursing",
    archetype: "registered_nurse",
    expectedTotalElapsedMonths: 60,
    name: "Hannah Abbott",
    email: "hannah.abbott@synthetic.example",
    summary: "Licensed Registered Nurse (RN) with 5 years of ICU patient monitoring, Epic EHR documentation, and HIPAA triage.",
    items: [
      makeItem("cand-08", "08-exp-1", "experience", "Registered Nurse — ICU", {
        subtitle: "Mercy General Hospital",
        start_date: "Jan 2020",
        end_date: "Dec 2024",
        bullets: ["Delivered acute ICU patient care, administered IV medications, and charted vitals in Epic EHR."],
      }),
      makeItem("cand-08", "08-cert-1", "certification", "Registered Nurse (RN) License", {
        subtitle: "Texas Board of Nursing",
        end_date: "2026",
      }),
      makeItem("cand-08", "08-edu-1", "education", "BSN Nursing", {
        subtitle: "University of Texas Health",
        end_date: "2019",
      }),
      makeItem("cand-08", "08-sk-1", "skill", "Clinical Skills", {
        tags: ["RN License", "HIPAA", "Epic EHR", "Patient Triage"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-09",
    label: "Financial Auditor & CPA",
    domain: "Finance / Accounting",
    archetype: "financial_auditor",
    expectedTotalElapsedMonths: 48,
    name: "Neha Kapoor",
    email: "neha.kapoor@synthetic.example",
    summary: "Licensed CPA with 4 years performing GAAP financial audits, GL reconciliation, and statutory compliance.",
    items: [
      makeItem("cand-09", "09-exp-1", "experience", "Senior Audit Associate", {
        subtitle: "grant-audit LLP",
        start_date: "Jan 2021",
        end_date: "Dec 2024",
        bullets: ["Executed quarterly GAAP audits and automated Excel variance models across 14 enterprise accounts."],
      }),
      makeItem("cand-09", "09-cert-1", "certification", "Certified Public Accountant (CPA)", {
        subtitle: "AICPA",
        end_date: "2022",
      }),
      makeItem("cand-09", "09-edu-1", "education", "M.Com Accounting", {
        subtitle: "Delhi University",
        end_date: "2020",
      }),
      makeItem("cand-09", "09-sk-1", "skill", "Accounting Tools", {
        tags: ["GAAP", "Audit", "Excel", "QuickBooks", "CPA"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-10",
    label: "Overlapping Freelance Developer",
    domain: "Full Stack / Mobile",
    archetype: "overlapping_freelancer",
    // Jan 2023 - Dec 2023 (12m) overlaps Jul 2023 - Jun 2024 (12m) -> Union Jan 2023 - Jun 2024 = 18m!
    expectedTotalElapsedMonths: 18,
    name: "Tariq Mansoor",
    email: "tariq.mansoor@synthetic.example",
    summary: "Full-stack Next.js and React contractor delivering concurrent web applications and PostgreSQL integrations.",
    items: [
      makeItem("cand-10", "10-exp-1", "experience", "Contract Next.js Developer", {
        subtitle: "Client Alpha",
        start_date: "Jan 2023",
        end_date: "Dec 2023",
        bullets: ["Built TypeScript Next.js portals connected to PostgreSQL and Vercel deployments."],
      }),
      makeItem("cand-10", "10-exp-2", "experience", "Freelance React Consultant", {
        subtitle: "Client Beta",
        start_date: "Jul 2023",
        end_date: "Jun 2024",
        bullets: ["Shipped responsive React dashboards and REST API integrations concurrently."],
      }),
      makeItem("cand-10", "10-edu-1", "education", "B.Sc. Software Systems", {
        subtitle: "National College",
        end_date: "2022",
      }),
      makeItem("cand-10", "10-sk-1", "skill", "Web Stack", {
        tags: ["Next.js", "React", "TypeScript", "PostgreSQL", "Vercel"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-11",
    label: "AI/ML Research Scientist",
    domain: "Machine Learning / AI",
    archetype: "ml_researcher",
    expectedTotalElapsedMonths: 36,
    name: "Dr. Mei Chen",
    email: "mei.chen@synthetic.example",
    summary: "Applied AI Engineer with 3 years training PyTorch Transformers, LLM evaluation suites, and CUDA inference in Python.",
    items: [
      makeItem("cand-11", "11-exp-1", "experience", "Applied ML Engineer", {
        subtitle: "VectorMind AI",
        start_date: "Jan 2022",
        end_date: "Dec 2024",
        bullets: ["Fine-tuned PyTorch Transformers models and containerized LLM APIs with Docker."],
      }),
      makeItem("cand-11", "11-pub-1", "publication", "Efficient Quantized Attention", {
        subtitle: "NeurIPS Workshop",
        end_date: "2024",
        bullets: ["Published empirical latency benchmarks on CUDA kernels."],
      }),
      makeItem("cand-11", "11-edu-1", "education", "Ph.D. Computer Science", {
        subtitle: "UW Seattle",
        end_date: "2022",
      }),
      makeItem("cand-11", "11-sk-1", "skill", "ML & Systems", {
        tags: ["PyTorch", "Transformers", "LLMs", "Python", "Docker", "CUDA"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-12",
    label: "Part-Time & Concurrent Student Worker",
    domain: "Software / Retail",
    archetype: "concurrent_part_time",
    expectedTotalElapsedMonths: 12, // Jan 2024 - Dec 2024 union of concurrent 6m + 12m
    name: "Lucas Ortega",
    email: "lucas.ortega@synthetic.example",
    summary: "CS student balancing concurrent campus teaching assistantship and part-time frontend engineering.",
    items: [
      makeItem("cand-12", "12-exp-1", "experience", "Frontend Intern", {
        subtitle: "PixelCraft",
        start_date: "Jan 2024",
        end_date: "Dec 2024",
        bullets: ["Implemented accessible React and Tailwind CSS components."],
      }),
      makeItem("cand-12", "12-exp-2", "experience", "Teaching Assistant", {
        subtitle: "State Tech",
        start_date: "Jun 2024",
        end_date: "Nov 2024",
        bullets: ["Graded TypeScript lab assignments during overlapping semester."],
      }),
      makeItem("cand-12", "12-edu-1", "education", "B.S. Computer Science", {
        subtitle: "State Tech",
        end_date: "2025",
      }),
      makeItem("cand-12", "12-sk-1", "skill", "Frontend", {
        tags: ["React", "TypeScript", "CSS", "Tailwind"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-13",
    label: "Candidate with 18-Month Employment Gap",
    domain: "Technical Support / SaaS",
    archetype: "employment_gap",
    // Jan 2021 - Dec 2022 (24m) + Jul 2024 - Jun 2025 (12m) = 36m elapsed, 18m gap!
    expectedTotalElapsedMonths: 36,
    name: "Rachel Greenwald",
    email: "rachel.g@synthetic.example",
    summary: "SaaS Technical Support specialist with 3 years resolving API tickets in Zendesk and SQL diagnostics.",
    items: [
      makeItem("cand-13", "13-exp-1", "experience", "Tier-2 Support Engineer", {
        subtitle: "CloudDesk",
        start_date: "Jul 2024",
        end_date: "Jun 2025",
        bullets: ["Resolved complex webhook and REST API issues using SQL queries and Zendesk."],
      }),
      makeItem("cand-13", "13-exp-2", "experience", "Support Analyst", {
        subtitle: "HelpHub",
        start_date: "Jan 2021",
        end_date: "Dec 2022",
        bullets: ["Managed escalations in Jira and documented troubleshooting SOPs."],
      }),
      makeItem("cand-13", "13-edu-1", "education", "B.A. Information Systems", {
        subtitle: "City University",
        end_date: "2020",
      }),
      makeItem("cand-13", "13-sk-1", "skill", "Support Stack", {
        tags: ["Zendesk", "SQL", "Jira", "REST APIs"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-14",
    label: "Unicode / Diacritics / Multilingual Candidate",
    domain: "Frontend / Internationalization",
    archetype: "unicode_multilingual",
    expectedTotalElapsedMonths: 24,
    name: "José-María Álvarez-Núñez",
    email: "jose.alvarez@synthetic.example",
    summary: "Frontend engineer specializing in TypeScript, React, Next.js — built localized UIs across English, Español, and हिन्दी.",
    profileOverrides: {
      location: "Zürich / São Paulo — Remote",
      languages: [
        { name: "English", proficiency: "Fluent" },
        { name: "Español", proficiency: "Native" },
        { name: "हिन्दी", proficiency: "Conversational" },
      ],
    },
    items: [
      makeItem("cand-14", "14-exp-1", "experience", "Senior UI Engineer —国际化", {
        subtitle: "Atelier Café Systems GmbH",
        start_date: "Jan 2023",
        end_date: "Dec 2024",
        bullets: ["Delivered WCAG-compliant React & TypeScript portals supporting RTL and CJK typography."],
      }),
      makeItem("cand-14", "14-edu-1", "education", "Dipl.-Ing. Informatik", {
        subtitle: "ETH-Partner Hochschule",
        end_date: "2022",
      }),
      makeItem("cand-14", "14-sk-1", "skill", "Frontend Engineering", {
        tags: ["React", "TypeScript", "Next.js", "CSS", "Tailwind"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-15",
    label: "Sparse 4-Line Minimal Resume",
    domain: "General",
    archetype: "minimal_sparse",
    expectedTotalElapsedMonths: 0,
    name: "Sam Taylor",
    email: "sam.taylor@synthetic.example",
    summary: "",
    profileOverrides: { phone: null, location: null, linkedin_url: null, languages: [] },
    items: [
      makeItem("cand-15", "15-edu-1", "education", "B.S. General Studies", {
        subtitle: "Valley College",
        end_date: "2025",
      }),
      makeItem("cand-15", "15-sk-1", "skill", "Skills", {
        tags: ["Communication", "Excel"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-16",
    label: "Dense Veteran Multi-Page Candidate",
    domain: "Software Engineering / Platform",
    archetype: "dense_multi_page",
    expectedTotalElapsedMonths: 144, // 2013 - 2024 = 12 years
    name: "Vikramaditya Deshmukh",
    email: "vikram.d@synthetic.example",
    summary: "Principal architect with 12 years leading cloud migrations, distributed Java/Go backends, React platforms, and compliance.",
    items: [
      ...Array.from({ length: 10 }, (_, idx) => {
        const y = 2024 - idx;
        return makeItem("cand-16", `16-exp-${idx + 1}`, "experience", `Principal / Lead Engineer Role #${idx + 1}`, {
          subtitle: `Enterprise Tech Corp ${idx + 1}`,
          start_date: `Jan ${y}`,
          end_date: `Dec ${y}`,
          bullets: [
            `Led platform architecture #${idx + 1} reducing cloud infrastructure latency by ${15 + idx}% across AWS regions.`,
            `Mentored cross-functional squads delivering PostgreSQL, Docker, Kubernetes, and React milestones.`,
          ],
        });
      }),
      makeItem("cand-16", "16-exp-older", "experience", "Software Engineer", {
        subtitle: "Foundations Ltd",
        start_date: "Jan 2013",
        end_date: "Dec 2014",
        bullets: ["Built core Java APIs and automated CI test pipelines."],
      }),
      ...Array.from({ length: 6 }, (_, idx) =>
        makeItem("cand-16", `16-proj-${idx + 1}`, "project", `Open Source Distributed Tool ${idx + 1}`, {
          bullets: [`Engineered high-throughput telemetry utility ${idx + 1} adopted across internal services.`],
        })
      ),
      makeItem("cand-16", "16-edu-1", "education", "M.Tech Computer Science", {
        subtitle: "IIT Bombay",
        end_date: "2012",
      }),
      makeItem("cand-16", "16-sk-1", "skill", "Engineering & Architecture", {
        tags: [
          "Java", "Go", "TypeScript", "React", "Next.js", "PostgreSQL", "Docker", "Kubernetes",
          "Terraform", "AWS", "Kafka", "Redis", "GraphQL", "CI/CD", "Linux",
        ],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-17",
    label: "Broken & Inverted Dates Candidate",
    domain: "Software Engineering",
    archetype: "broken_inverted_dates",
    expectedTotalElapsedMonths: 24, // 2021-2022 valid 24m; inverted "Dec 2024 – Jan 2023" MUST NOT add false positive months!
    expectedHasIncompleteDates: true,
    expectedHasInvertedDates: true,
    name: "Karan Mehta",
    email: "karan.mehta@synthetic.example",
    summary: "Developer whose draft contains an inverted date range typo alongside one valid 2-year role.",
    items: [
      makeItem("cand-17", "17-exp-bad", "experience", "Backend Developer (Inverted Date Typo)", {
        subtitle: "TypoSoft",
        start_date: "Dec 2024",
        end_date: "Jan 2023",
        bullets: ["Built Node.js APIs."],
      }),
      makeItem("cand-17", "17-exp-ok", "experience", "Web Developer", {
        subtitle: "SolidWeb",
        start_date: "Jan 2021",
        end_date: "Dec 2022",
        bullets: ["Maintained React and PostgreSQL modules."],
      }),
      makeItem("cand-17", "17-edu-1", "education", "B.Tech IT", { subtitle: "Metro Institute", end_date: "2020" }),
      makeItem("cand-17", "17-sk-1", "skill", "Core Skills", { tags: ["React", "Node.js", "PostgreSQL"] }),
    ],
  }),

  buildCandidate({
    id: "cand-18",
    label: "Future Start Employment Candidate",
    domain: "Software Engineering",
    archetype: "future_employment_only",
    expectedTotalElapsedMonths: 0, // Upcoming future offer Jan 2028 - Dec 2028 MUST count as 0 elapsed months!
    expectedHasFutureDates: true,
    name: "Ananya Rao",
    email: "ananya.rao@synthetic.example",
    summary: "Incoming graduate hire with a future-dated offer and zero completed industry experience yet.",
    items: [
      makeItem("cand-18", "18-exp-future", "experience", "Incoming Graduate Engineer", {
        subtitle: "FutureCorp",
        start_date: "Jan 2028",
        end_date: "Dec 2028",
        bullets: ["Scheduled to join cloud infrastructure team in 2028."],
      }),
      makeItem("cand-18", "18-edu-1", "education", "B.Tech CS", { subtitle: "National Tech", end_date: "2027" }),
      makeItem("cand-18", "18-sk-1", "skill", "Languages", { tags: ["Python", "SQL"] }),
    ],
  }),

  buildCandidate({
    id: "cand-19",
    label: "Hackathon & Projects Only Student",
    domain: "Web Development",
    archetype: "zero_experience_projects_only",
    expectedTotalElapsedMonths: 0,
    name: "Owen Park",
    email: "owen.park@synthetic.example",
    summary: "Self-taught student developer building Next.js, React, and TypeScript open-source projects.",
    items: [
      makeItem("cand-19", "19-proj-1", "project", "TaskFlow Next.js App", {
        bullets: ["Built full-stack TypeScript Next.js task board backed by PostgreSQL and Vercel."],
      }),
      makeItem("cand-19", "19-ach-1", "achievement", "Regional Hackathon Winner", {
        bullets: ["Placed 1st among 60 student teams building accessible React tooling."],
      }),
      makeItem("cand-19", "19-edu-1", "education", "B.S. Computer Science (Sophomore)", {
        subtitle: "Pacific State",
        end_date: "2028",
      }),
      makeItem("cand-19", "19-sk-1", "skill", "Web Skills", {
        tags: ["React", "Next.js", "TypeScript", "CSS", "Tailwind", "PostgreSQL"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-20",
    label: "Senior DevOps & SRE Engineer",
    domain: "DevOps / Cloud Infrastructure",
    archetype: "devops_sre",
    expectedTotalElapsedMonths: 60,
    name: "Claire Lindqvist",
    email: "claire.l@synthetic.example",
    summary: "Cloud SRE with 5 years automating AWS infrastructure with Terraform, Kubernetes, Docker, Linux, and CI/CD.",
    items: [
      makeItem("cand-20", "20-exp-1", "experience", "Senior DevOps Engineer", {
        subtitle: "NordicCloud",
        start_date: "Jan 2020",
        end_date: "Dec 2024",
        bullets: ["Managed EKS Kubernetes clusters with Terraform IaC, Docker containers, and GitHub Actions CI/CD."],
      }),
      makeItem("cand-20", "20-edu-1", "education", "B.S. Systems Engineering", { subtitle: "Royal Tech", end_date: "2019" }),
      makeItem("cand-20", "20-sk-1", "skill", "DevOps", {
        tags: ["Kubernetes", "Terraform", "AWS", "Docker", "CI/CD", "Linux", "Python"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-21",
    label: "B2B SaaS Product Manager",
    domain: "Product Management",
    archetype: "product_manager",
    expectedTotalElapsedMonths: 36,
    name: "Jordan Hayes",
    email: "jordan.hayes@synthetic.example",
    summary: "Product Manager with 3 years owning B2B SaaS roadmaps, SQL funnel metrics, Jira backlogs, and user research.",
    items: [
      makeItem("cand-21", "21-exp-1", "experience", "Product Manager", {
        subtitle: "MetricPulse SaaS",
        start_date: "Jan 2022",
        end_date: "Dec 2024",
        bullets: ["Led product roadmap in Jira, wrote SQL cohort analyses, and partnered with Figma design teams."],
      }),
      makeItem("cand-21", "21-edu-1", "education", "MBA", { subtitle: "Northwestern Kellog-Synth", end_date: "2021" }),
      makeItem("cand-21", "21-sk-1", "skill", "Product", {
        tags: ["Product Roadmap", "Jira", "SQL", "User Research", "Figma", "A/B Testing"],
      }),
    ],
  }),

  buildCandidate({
    id: "cand-22",
    label: "Data Analyst (SQL / Power BI / Python)",
    domain: "Data & Analytics",
    archetype: "data_analyst",
    expectedTotalElapsedMonths: 24,
    name: "Sophia Al-Mansoor",
    email: "sophia.am@synthetic.example",
    summary: "Data Analyst with 2 years crafting SQL warehouse queries, Python ETL scripts, and Power BI executive dashboards.",
    items: [
      makeItem("cand-22", "22-exp-1", "experience", "Data Analyst", {
        subtitle: "RetailMetrics Co",
        start_date: "Jan 2023",
        end_date: "Dec 2024",
        bullets: ["Built Power BI and Tableau dashboards backed by PostgreSQL SQL queries and Python pandas."],
      }),
      makeItem("cand-22", "22-edu-1", "education", "B.S. Statistics", { subtitle: "State University", end_date: "2022" }),
      makeItem("cand-22", "22-sk-1", "skill", "Analytics", { tags: ["SQL", "Python", "Power BI", "Tableau", "Excel"] }),
    ],
  }),

  buildCandidate({
    id: "cand-23",
    label: "Cybersecurity SOC Analyst",
    domain: "Cybersecurity",
    archetype: "security_analyst",
    expectedTotalElapsedMonths: 36,
    name: "Ethan Cross",
    email: "ethan.cross@synthetic.example",
    summary: "SOC Tier-2 Analyst with 3 years investigating SIEM alerts in Splunk and automating incident response in Python.",
    items: [
      makeItem("cand-23", "23-exp-1", "experience", "SOC Analyst Tier 2", {
        subtitle: "Aegis Defense",
        start_date: "Jan 2022",
        end_date: "Dec 2024",
        bullets: ["Triaged SIEM alerts in Splunk and coordinated phishing incident response playbooks."],
      }),
      makeItem("cand-23", "23-cert-1", "certification", "CompTIA Security+", { subtitle: "CompTIA", end_date: "2022" }),
      makeItem("cand-23", "23-edu-1", "education", "B.S. Cybersecurity", { subtitle: "Tech Institute", end_date: "2021" }),
      makeItem("cand-23", "23-sk-1", "skill", "Security", { tags: ["SIEM", "Splunk", "Incident Response", "Python", "Linux"] }),
    ],
  }),

  buildCandidate({
    id: "cand-24",
    label: "Android Senior Mobile Developer",
    domain: "Mobile Engineering (Android)",
    archetype: "senior_android_dev",
    expectedTotalElapsedMonths: 54, // Jul 2020 - Dec 2024
    name: "Siddharth Rao",
    email: "sid.rao@synthetic.example",
    summary: "Senior Android Engineer with 4.5 years building offline-first Kotlin, Jetpack Compose, Hilt, and Media3 apps.",
    items: [
      makeItem("cand-24", "24-exp-1", "experience", "Senior Android Developer", {
        subtitle: "MediaStream Mobile",
        start_date: "Jul 2020",
        end_date: "Dec 2024",
        bullets: ["Architected Jetpack Compose + Hilt + Media3 video player applications for 500k monthly Android users."],
      }),
      makeItem("cand-24", "24-edu-1", "education", "B.E. Computer Science", { subtitle: "Bangalore Tech", end_date: "2020" }),
      makeItem("cand-24", "24-sk-1", "skill", "Android Stack", { tags: ["Kotlin", "Jetpack Compose", "Hilt", "Media3", "Android", "Git"] }),
    ],
  }),

  buildCandidate({
    id: "cand-25",
    label: "Operations & ISO Compliance Specialist",
    domain: "Operations / Compliance",
    archetype: "operations_compliance",
    expectedTotalElapsedMonths: 36,
    name: "Daniela Silva",
    email: "daniela.silva@synthetic.example",
    summary: "Operations auditor with 3 years managing ISO 9001 quality SOPs, vendor audits, and SLA scorecards.",
    items: [
      makeItem("cand-25", "25-exp-1", "experience", "Quality & Compliance Coordinator", {
        subtitle: "Atlas Manufacturing",
        start_date: "Jan 2022",
        end_date: "Dec 2024",
        bullets: ["Led internal ISO 9001 vendor audits and maintained corrective SOP documentation in Excel."],
      }),
      makeItem("cand-25", "25-edu-1", "education", "B.S. Industrial Engineering", { subtitle: "Central Tech", end_date: "2021" }),
      makeItem("cand-25", "25-sk-1", "skill", "Compliance", { tags: ["ISO 9001", "SOP", "Vendor Audits", "Excel"] }),
    ],
  }),

  buildCandidate({
    id: "cand-26",
    label: "Junior React / TypeScript Frontend Developer",
    domain: "Frontend Engineering",
    archetype: "junior_frontend",
    expectedTotalElapsedMonths: 12,
    name: "Maya Lin",
    email: "maya.lin@synthetic.example",
    summary: "Frontend developer with 1 year shipping responsive React, TypeScript, and Tailwind CSS interfaces.",
    items: [
      makeItem("cand-26", "26-exp-1", "experience", "Junior Frontend Developer", {
        subtitle: "BrightWeb Studio",
        start_date: "Jan 2024",
        end_date: "Dec 2024",
        bullets: ["Built modular React and TypeScript UI views styled cleanly with Tailwind CSS."],
      }),
      makeItem("cand-26", "26-edu-1", "education", "B.S. Web Design", { subtitle: "Harbor College", end_date: "2023" }),
      makeItem("cand-26", "26-sk-1", "skill", "Frontend Stack", { tags: ["React", "TypeScript", "CSS", "Tailwind", "HTML"] }),
    ],
  }),

  buildCandidate({
    id: "cand-27",
    label: "Mechanical CAD Engineer",
    domain: "Mechanical Engineering",
    archetype: "mechanical_cad",
    expectedTotalElapsedMonths: 48,
    name: "Noah Becker",
    email: "noah.becker@synthetic.example",
    summary: "Mechanical Engineer with 4 years designing sheet-metal assemblies in SolidWorks and AutoCAD with FEA validation.",
    items: [
      makeItem("cand-27", "27-exp-1", "experience", "Mechanical Design Engineer", {
        subtitle: "Precision Dynamics",
        start_date: "Jan 2021",
        end_date: "Dec 2024",
        bullets: ["Modeled CNC tolerances in SolidWorks and ran thermal FEA simulations."],
      }),
      makeItem("cand-27", "27-edu-1", "education", "B.S. Mechanical Engineering", { subtitle: "Michigan Tech", end_date: "2020" }),
      makeItem("cand-27", "27-sk-1", "skill", "CAD", { tags: ["SolidWorks", "AutoCAD", "FEA", "DFM"] }),
    ],
  }),

  buildCandidate({
    id: "cand-28",
    label: "SaaS Technical Support Lead",
    domain: "Technical Support / Customer Success",
    archetype: "tech_support_lead",
    expectedTotalElapsedMonths: 48,
    name: "Hannah Park-Kim",
    email: "hannah.pk@synthetic.example",
    summary: "Technical Support Lead with 4 years debugging SaaS REST APIs, Zendesk queues, Salesforce CRM, and SQL logs.",
    items: [
      makeItem("cand-28", "28-exp-1", "experience", "Technical Support Lead", {
        subtitle: "PipeStream SaaS",
        start_date: "Jan 2021",
        end_date: "Dec 2024",
        bullets: ["Troubleshot customer webhook failures, wrote SQL diagnostic scripts, and managed Zendesk & Jira."],
      }),
      makeItem("cand-28", "28-edu-1", "education", "B.S. Computer Information Systems", { subtitle: "Bay State", end_date: "2020" }),
      makeItem("cand-28", "28-sk-1", "skill", "Support", { tags: ["Zendesk", "Salesforce", "SQL", "REST APIs", "Jira"] }),
    ],
  }),

  buildCandidate({
    id: "cand-29",
    label: "Year-Only & Partial-Date Candidate",
    domain: "Backend Engineering",
    archetype: "year_only_dates",
    // "2022" - "2023" year-only expands Jan 2022 - Dec 2023 (24m) with hasIncompleteDates = true
    expectedTotalElapsedMonths: 24,
    expectedHasIncompleteDates: true,
    name: "Liam O'Connor",
    email: "liam.oc@synthetic.example",
    summary: "Backend Python and PostgreSQL developer with approximate year-only employment timeline.",
    items: [
      makeItem("cand-29", "29-exp-1", "experience", "Python Developer", {
        subtitle: "Emerald Software",
        start_date: "2022",
        end_date: "2023",
        bullets: ["Built FastAPI endpoints and PostgreSQL migrations."],
      }),
      makeItem("cand-29", "29-edu-1", "education", "B.S. Computing", { subtitle: "Trinity Synth", end_date: "2021" }),
      makeItem("cand-29", "29-sk-1", "skill", "Python Stack", { tags: ["Python", "PostgreSQL", "Docker"] }),
    ],
  }),

  buildCandidate({
    id: "cand-30",
    label: "Hidden-Item Privacy Control Candidate",
    domain: "Full Stack Engineering",
    archetype: "hidden_items_present",
    expectedTotalElapsedMonths: 24, // hidden item MUST NOT leak into evidence/PDF/experience!
    name: "Riya Banerjee",
    email: "riya.b@synthetic.example",
    summary: "Full-stack Next.js and PostgreSQL engineer.",
    items: [
      makeItem("cand-30", "30-exp-vis", "experience", "Full Stack Engineer", {
        subtitle: "Visible Labs",
        start_date: "Jan 2023",
        end_date: "Dec 2024",
        bullets: ["Developed Next.js, TypeScript, and PostgreSQL features."],
      }),
      makeItem("cand-30", "30-exp-hid", "experience", "SECRET HIDDEN VOICE BPO JOB", {
        subtitle: "Hidden Call Center",
        start_date: "Jan 2020",
        end_date: "Dec 2022",
        metadata: { visible: false },
        bullets: ["Handled inbound calls and CSAT support."],
      }),
      makeItem("cand-30", "30-edu-1", "education", "B.Tech CSE", { subtitle: "Calcutta Synth", end_date: "2022" }),
      makeItem("cand-30", "30-sk-1", "skill", "Stack", { tags: ["Next.js", "TypeScript", "React", "PostgreSQL"] }),
    ],
  }),
];

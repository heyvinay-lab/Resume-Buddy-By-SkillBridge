import { describe, expect, it } from "vitest";
import { buildCareerEvidencePool } from "@/features/tailoring/services/evidenceBuilder";
import {
  buildEligibilityAnalysis,
  classifyTailoringStrategy,
  matchRequirementsToEvidence,
} from "@/features/tailoring/services/evidenceMatcher";
import { calculateExperienceMetrics } from "@/features/tailoring/services/experienceEngine";
import { analyzeJobDescriptionDeterministic } from "@/features/tailoring/services/jobIntelligence";
import { TailorV2RequestSchema } from "@/features/tailoring/schemas";
import { buildFit, fitInput, fitSchema } from "@/lib/ai/job-fit";
import { AiPrivacyError } from "@/lib/ai/sanitize-pii";
import { computeResumeAnalysis } from "@/lib/resume/analysis-engine";
import { buildBaseResumeContent } from "@/lib/resume/base-resume";
import type { MasterBankItem, Profile, TailoredResumeContent } from "@/types/resume";

const BASE_PROFILE: Profile = {
  id: "jf-user-1",
  email: "kavya.nair@example.test",
  full_name: "Kavya Nair",
  phone: "+91 98765 43210",
  location: "Kochi, India",
  linkedin_url: "https://linkedin.com/in/kavya-nair-demo",
  github_url: "https://github.com/kavya-nair-demo",
  portfolio_url: "https://kavyanair.example.test",
  social_links: [{ id: "s1", label: "Blog", url: "https://notes.kavyanair.dev/posts" }],
  summary: "",
  languages: [{ name: "English", proficiency: "Fluent" }],
  is_guest: false,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

function makeItem(
  id: string,
  item_type: MasterBankItem["item_type"],
  title: string,
  opts: Partial<MasterBankItem> = {}
): MasterBankItem {
  return {
    id,
    user_id: BASE_PROFILE.id,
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
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...opts,
  };
}

function analyzeCandidate(
  profile: Profile,
  items: MasterBankItem[],
  jobDescription: string,
  overrideContent?: TailoredResumeContent
) {
  const content = overrideContent ?? buildBaseResumeContent(profile, items);
  const jobAnalysis = analyzeJobDescriptionDeterministic(jobDescription);
  const { evidence } = buildCareerEvidencePool({
    profile,
    careerProfileItems: items,
    baseContent: content,
  });
  const experienceReport = calculateExperienceMetrics(evidence, {
    targetDomain: jobAnalysis.department ?? jobAnalysis.industry ?? undefined,
    summary: content.summary,
  });
  const matches = matchRequirementsToEvidence({
    jobAnalysis,
    evidencePool: evidence,
    experienceReport,
  });
  const strategy = classifyTailoringStrategy({
    jobAnalysis,
    matches,
    experienceReport,
    evidencePool: evidence,
  });
  const eligibility = buildEligibilityAnalysis({
    content,
    templateId: "classic",
    jobAnalysis,
    matches,
    experienceReport,
    evidencePool: evidence,
    strategy: strategy.strategy,
  });
  return { content, jobAnalysis, evidence, experienceReport, matches, strategy, eligibility };
}

describe("Job Fit Review — JF-01..JF-20 matrix, privacy & ATS consistency", () => {
  const javaDevItems = [
    makeItem("j1", "experience", "Java Backend Developer", {
      subtitle: "Nimbus Payments",
      start_date: "Jan 2023",
      end_date: "Dec 2025",
      bullets: ["Built Spring Boot REST APIs backed by PostgreSQL and Docker containers."],
      tags: ["Java", "Spring Boot", "PostgreSQL", "Docker", "REST APIs"],
    }),
    makeItem("j2", "education", "B.Tech in Computer Science", {
      start_date: "2019",
      end_date: "2023",
    }),
  ];

  it("JF-01: Java backend developer applying for Java Spring Boot role", () => {
    const jd = "Required: 2+ years Java, Spring Boot, PostgreSQL, REST APIs. Preferred: Docker.";
    const res = analyzeCandidate(BASE_PROFILE, javaDevItems, jd);
    expect(res.strategy.strategy).toBe("direct");
    expect(res.experienceReport.totalProfessionalMonths).toBeGreaterThanOrEqual(24);
    const input = fitInput(jd, res.content.summary, javaDevItems, BASE_PROFILE.languages, BASE_PROFILE);
    const fit = buildFit(
      input.sanitizedJob,
      input.evidence,
      fitSchema.parse({
        checks: [
          {
            requirement: "Spring Boot",
            priority: "required",
            match: "strong",
            evidenceId: 1,
            reason: "Built Spring Boot REST APIs in production.",
            action: "Highlight throughput or API reliability.",
            topic: "",
          },
          {
            requirement: "Docker",
            priority: "preferred",
            match: "strong",
            evidenceId: 2,
            reason: "Packaged backend services with Docker.",
            action: "Note container setup details.",
            topic: "",
          },
        ],
      }),
      BASE_PROFILE
    );
    expect(fit.score).toBe(100);
    expect(fit.omitted).toBe(0);
  });

  it("JF-02: Java developer applying for Python ML role surfaces missing ML skills and official docs", () => {
    const jd = "Required: Python, PyTorch, machine learning model training. Preferred: Docker.";
    const input = fitInput(jd, "", javaDevItems, BASE_PROFILE.languages, BASE_PROFILE);
    const fit = buildFit(
      input.sanitizedJob,
      input.evidence,
      fitSchema.parse({
        checks: [
          {
            requirement: "Python",
            priority: "required",
            match: "unproven",
            evidenceId: -1,
            reason: "Not shown in visible entries.",
            action: "Build a small FastAPI service in Python.",
            topic: "Python",
          },
          {
            requirement: "PyTorch",
            priority: "required",
            match: "unproven",
            evidenceId: -1,
            reason: "No ML training bullets found.",
            action: "Complete a PyTorch classification notebook.",
            topic: "PyTorch",
          },
          {
            requirement: "Docker",
            priority: "preferred",
            match: "strong",
            evidenceId: 1,
            reason: "Used Docker with Java APIs.",
            action: "Highlight containerization.",
            topic: "",
          },
        ],
      }),
      BASE_PROFILE
    );
    expect(fit.score).toBe(20);
    expect(fit.checks.find((c) => c.requirement === "Python")?.course?.url).toBe(
      "https://docs.python.org/3/tutorial/"
    );
    expect(fit.checks.find((c) => c.requirement === "PyTorch")?.course?.url).toBe(
      "https://pytorch.org/tutorials/beginner/basics/intro.html"
    );
    expect(fit.checks.find((c) => c.requirement === "Python")?.proof).toBeNull();
  });

  it("JF-03: Final-year student applying for an internship counts projects without inflating employment", () => {
    const studentItems = [
      makeItem("s1", "project", "Resume Parser Web App", {
        bullets: ["Built TypeScript and React UI with Node.js APIs."],
        tags: ["TypeScript", "React", "Node.js"],
      }),
      makeItem("s2", "education", "B.Tech CS (Final Year)", {
        start_date: "2023",
        end_date: "2027",
        is_current: true,
      }),
    ];
    const jd = "Software Engineering Intern. Required: React, TypeScript, REST APIs or Node.js.";
    const res = analyzeCandidate(BASE_PROFILE, studentItems, jd);
    expect(res.experienceReport.totalProfessionalMonths).toBe(0);
    expect(res.experienceReport.academicProjectCount).toBe(1);
    expect(res.experienceReport.isStudentOrFresherLikely).toBe(true);
  });

  it("JF-04: Fresher applying for 5-year senior role flags mandatory experience gap", () => {
    const fresherItems = [
      makeItem("f1", "project", "Course Project", {
        bullets: ["Built Java web app."],
        tags: ["Java"],
      }),
      makeItem("f2", "education", "B.Tech CS", { start_date: "2022", end_date: "2026" }),
    ];
    const jd = "Senior Backend Engineer. Required: 5+ years of production Java and distributed systems experience.";
    const res = analyzeCandidate(BASE_PROFILE, fresherItems, jd);
    expect(res.jobAnalysis.minimumYears).toBe(5);
    expect(res.experienceReport.totalProfessionalMonths).toBe(0);
    expect(res.strategy.compatibilityWarning.visible).toBe(true);
  });

  it("JF-05: AI/ML candidate applying for US inbound voice BPO (3+ yrs) keeps ATS separate from Job Match", () => {
    const aiItems = [
      makeItem("a1", "project", "LLM Eval Toolkit", {
        bullets: ["Evaluated Python RAG pipelines using PyTorch and Hugging Face."],
        tags: ["Python", "PyTorch", "LLM", "RAG"],
      }),
      makeItem("a2", "education", "B.Tech AI & ML", { start_date: "2023", end_date: "2027", is_current: true }),
    ];
    const jd =
      "US Inbound Voice BPO Executive. No freshers. Required: 3+ years of US inbound voice process experience handling calls and CSAT.";
    const res = analyzeCandidate(
      { ...BASE_PROFILE, summary: "Final-year AI/ML undergraduate building PyTorch systems." },
      aiItems,
      jd
    );
    expect(res.strategy.strategy).toBe("mismatch");
    expect(res.strategy.compatibilityWarning.visible).toBe(true);
    const analysis = computeResumeAnalysis({
      content: res.content,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: jd,
    });
    expect(analysis.atsCompatibility.score).toBeGreaterThan(analysis.jobMatch?.score ?? 0);
    expect(analysis.jobMatch?.score).toBeLessThan(30);
  });

  it("JF-06: Frontend React developer applying for Next.js gets transferable recognition", () => {
    const reactItems = [
      makeItem("r1", "experience", "Frontend Developer", {
        start_date: "Jan 2024",
        end_date: "Dec 2025",
        bullets: ["Built accessible React SPAs with TypeScript and Tailwind CSS."],
        tags: ["React", "TypeScript", "Tailwind CSS"],
      }),
    ];
    const jd = "Required: React, Next.js, TypeScript.";
    const input = fitInput(jd, "", reactItems, [], BASE_PROFILE);
    const fit = buildFit(
      input.sanitizedJob,
      input.evidence,
      fitSchema.parse({
        checks: [
          { requirement: "React", priority: "required", match: "strong", evidenceId: 1, reason: "Built React apps.", action: "Highlight component architecture.", topic: "" },
          { requirement: "Next.js", priority: "required", match: "transferable", evidenceId: 1, reason: "Strong React foundation; Next.js SSR not shown.", action: "Build one App Router project.", topic: "Next.js" },
        ],
      }),
      BASE_PROFILE
    );
    expect(fit.score).toBe(75);
    expect(fit.checks.find((c) => c.requirement === "Next.js")?.match).toBe("transferable");
  });

  it("JF-07: Project-only evidence with zero employment stays non-employment", () => {
    const items = [
      makeItem("p1", "project", "Inventory API", {
        bullets: ["Built REST APIs with PostgreSQL and Docker."],
        tags: ["PostgreSQL", "Docker"],
      }),
    ];
    const res = analyzeCandidate(BASE_PROFILE, items, "Backend Engineer. Required: PostgreSQL, Docker, 2+ years industry experience.");
    expect(res.experienceReport.totalProfessionalMonths).toBe(0);
    expect(res.experienceReport.academicProjectCount).toBe(1);
  });

  it("JF-08: Freelance experience is tracked separately from full-time employment", () => {
    const items = [
      makeItem("fl1", "experience", "Freelance Web Developer", {
        subtitle: "Independent Clients",
        start_date: "Jan 2025",
        end_date: "Aug 2025",
        bullets: ["Delivered responsive websites for 3 SMB clients."],
        tags: ["JavaScript", "React"],
      }),
    ];
    const res = analyzeCandidate(BASE_PROFILE, items, "Frontend Developer. Required: React, JavaScript, client communication.");
    expect(res.experienceReport.freelanceMonths).toBeGreaterThan(0);
  });

  it("JF-09: Career gaps remain visible without fabricating continuity", () => {
    const items = [
      makeItem("g1", "experience", "Support Engineer", { start_date: "Jan 2020", end_date: "Dec 2020", bullets: ["Resolved tickets."] }),
      makeItem("g2", "experience", "Support Engineer", { start_date: "Jan 2024", end_date: "Dec 2024", bullets: ["Resolved tickets."] }),
    ];
    const res = analyzeCandidate(BASE_PROFILE, items, "Support Role. No career gaps. Required: 2+ years support experience.");
    expect(res.experienceReport.totalProfessionalMonths).toBeLessThanOrEqual(26);
  });

  it("JF-10: Missing education details do not crash analysis or invent degrees", () => {
    const items = [makeItem("e1", "skill", "Skills", { tags: ["Python", "SQL"] })];
    const res = analyzeCandidate(BASE_PROFILE, items, "Data Analyst. Required: Bachelor's degree, Python, SQL.");
    expect(res.content.education).toHaveLength(0);
    expect(res.matches.length).toBeGreaterThan(0);
  });

  it("JF-11: Candidate with no relevant skills scores zero coverage without fabricating evidence", () => {
    const jd = "Required: Kubernetes, Terraform, Rust.";
    const items = [makeItem("n1", "skill", "Languages", { tags: ["MS Excel"] })];
    const input = fitInput(jd, "", items, [], BASE_PROFILE);
    const fit = buildFit(
      input.sanitizedJob,
      input.evidence,
      fitSchema.parse({
        checks: [
          { requirement: "Kubernetes", priority: "required", match: "unproven", evidenceId: -1, reason: "Missing.", action: "Try local kind cluster.", topic: "Kubernetes" },
          { requirement: "Terraform", priority: "required", match: "unproven", evidenceId: -1, reason: "Missing.", action: "Follow intro tutorial.", topic: "Terraform" },
          { requirement: "Rust", priority: "required", match: "unproven", evidenceId: -1, reason: "Missing.", action: "Read the Rust book.", topic: "Rust" },
        ],
      }),
      BASE_PROFILE
    );
    expect(fit.score).toBe(0);
    expect(fit.checks.every((c) => c.proof === null)).toBe(true);
  });

  it("JF-12: Candidate satisfying all mandatory requirements hits 100% coverage", () => {
    const jd = "Required: Java, Spring Boot, PostgreSQL.";
    const input = fitInput(jd, "", javaDevItems, [], BASE_PROFILE);
    const fit = buildFit(
      input.sanitizedJob,
      input.evidence,
      fitSchema.parse({
        checks: [
          { requirement: "Java", priority: "required", match: "strong", evidenceId: 1, reason: "Used Java.", action: "Emphasize scale.", topic: "" },
          { requirement: "Spring Boot", priority: "required", match: "strong", evidenceId: 1, reason: "Built Spring Boot APIs.", action: "Show latency.", topic: "" },
          { requirement: "PostgreSQL", priority: "required", match: "strong", evidenceId: 1, reason: "Backed APIs with Postgres.", action: "Detail schema tuning.", topic: "" },
        ],
      }),
      BASE_PROFILE
    );
    expect(fit.score).toBe(100);
  });

  it("JF-13: Contradictory experience thresholds are detected explicitly", () => {
    const jd = [
      "US Inbound Voice BPO Executive",
      "- 2-4 years of US Voice BPO experience",
      "- Must have 3+ years of US inbound voice process experience",
      "- No freshers",
    ].join("\n");
    const res = analyzeCandidate(BASE_PROFILE, javaDevItems, jd);
    expect(res.jobAnalysis.contradictions.length).toBeGreaterThan(0);
  });

  it("JF-14: Alternative requirements stay intact as quoted requirement spans", () => {
    const jd = "Required: Python or Java backend experience. Preferred: FastAPI or Spring Boot.";
    const input = fitInput(jd, "", javaDevItems, [], BASE_PROFILE);
    const fit = buildFit(
      input.sanitizedJob,
      input.evidence,
      fitSchema.parse({
        checks: [
          { requirement: "Python or Java backend experience", priority: "required", match: "strong", evidenceId: 1, reason: "Java satisfies the alternative.", action: "Lead with Java backend work.", topic: "" },
        ],
      }),
      BASE_PROFILE
    );
    expect(fit.score).toBe(100);
    expect(fit.checks[0].requirement).toBe("Python or Java backend experience");
  });

  it("JF-15: Generic boilerplate-only JD yields null score instead of fake percentage", () => {
    const jd = "We are a fast-growing company that values teamwork, excellence, and innovation with great perks.";
    const input = fitInput(jd, "", javaDevItems, [], BASE_PROFILE);
    const fit = buildFit(input.sanitizedJob, input.evidence, fitSchema.parse({ checks: [] }), BASE_PROFILE);
    expect(fit.score).toBeNull();
    expect(fit.checks).toHaveLength(0);
  });

  it("JF-16: Empty / too-short job description is rejected by request validation", () => {
    expect(TailorV2RequestSchema.safeParse({ job_description: "" }).success).toBe(false);
    expect(TailorV2RequestSchema.safeParse({ job_description: "Too short" }).success).toBe(false);
  });

  it("JF-17: Very long job description (near 20,000-char limit) validates and processes safely", () => {
    const jd = `Required: Java, Spring Boot, PostgreSQL.\n${"Maintain reliable backend services. ".repeat(540)}`.slice(0, 19_900);
    expect(TailorV2RequestSchema.safeParse({ job_description: jd }).success).toBe(true);
    const res = analyzeCandidate(BASE_PROFILE, javaDevItems, jd);
    expect(res.jobAnalysis.normalizedText.length).toBeGreaterThan(100);
  });

  it("JF-18 & JF-19: Switching/updating resume evidence does not leak hidden items or mutate originals", () => {
    const main = buildBaseResumeContent(BASE_PROFILE, javaDevItems);
    const mainSnapshot = JSON.stringify(main);
    const hiddenItems = [
      ...javaDevItems,
      makeItem("h1", "project", "Hidden Secret Project", { metadata: { visible: false }, bullets: ["Built Kubernetes infra."] }),
    ];
    const input = fitInput("Required: Kubernetes, Java.", "Kavya Nair in Kochi, India", hiddenItems, [], BASE_PROFILE);
    expect(input.userPrompt).not.toContain("Hidden Secret Project");
    expect(input.userPrompt).not.toContain("Kubernetes infra");
    expect(JSON.stringify(main)).toBe(mainSnapshot);
  });

  it("JF-20: AI privacy redaction strips candidate PII from prompts and blocks PII in search-link topics", () => {
    const piiSummary =
      "Kavya Nair based in Kochi, India. Reach kavya.nair@example.test or +91 98765 43210, see https://kavyanair.example.test and https://notes.kavyanair.dev/posts";
    const jd = "Hiring Backend Developer in Mumbai, India. Required: Java, Docker. Email recruiter@company.example";
    const input = fitInput(jd, piiSummary, javaDevItems, BASE_PROFILE.languages, BASE_PROFILE);

    expect(input.userPrompt).not.toContain("Kavya Nair");
    expect(input.userPrompt).not.toContain("Kochi");
    expect(input.userPrompt).not.toContain("kavya.nair@example.test");
    expect(input.userPrompt).not.toContain("98765");
    expect(input.userPrompt).not.toContain("kavyanair.example.test");
    expect(input.userPrompt).not.toContain("notes.kavyanair.dev");
    expect(input.userPrompt).not.toContain("recruiter@company.example");
    // JD city must stay intact for location requirement evaluation
    expect(input.sanitizedJob).toContain("Mumbai, India");

    const fit = buildFit(
      input.sanitizedJob,
      input.evidence,
      fitSchema.parse({
        checks: [
          {
            requirement: "Docker",
            priority: "required",
            match: "unproven",
            evidenceId: -1,
            reason: "Contact Kavya Nair at kavya.nair@example.test",
            action: "Learn Docker basics",
            topic: "Kavya Nair",
          },
          {
            requirement: "Java",
            priority: "required",
            match: "unproven",
            evidenceId: -1,
            reason: "Missing",
            action: "Review Java",
            topic: "9876543210",
          },
        ],
      }),
      BASE_PROFILE
    );
    expect(fit.checks[0].topic).toBe("");
    expect(fit.checks[0].reason).not.toContain("Kavya Nair");
    expect(fit.checks[0].reason).not.toContain("kavya.nair@example.test");
    expect(fit.checks[1].topic).toBe("");

    // Fail-closed on invalid input type
    expect(() => fitInput(123 as unknown as string, "", [], [], BASE_PROFILE)).toThrow(AiPrivacyError);
  });
});

import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { AtsScorePanel } from "@/components/resumes/AtsScorePanel";
import { resolveResumeAtsScore } from "@/components/resumes/ResumeDashboard";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import {
  ANALYSIS_ENGINE_VERSION,
  attachAnalysisSnapshot,
  buildSyncedResumePersistencePayload,
  computeResumeAnalysis,
  fingerprintContent,
  fingerprintJobDescription,
  resolveDashboardCardScoreDisplay,
  resolveResumeAnalysis,
} from "@/lib/resume/analysis-engine";
import { DEFAULT_RESUME_LAYOUT, emptyResume } from "@/lib/resume/document";
import { DEFAULT_PUBLICATION, projectPublication } from "@/lib/resume/publication";
import { SYNTHETIC_RESUME_FIXTURES } from "./fixtures/resumes";
import type { MasterBankItem, TailoredResume } from "@/types/resume";

function wrapProviders(child: ReactNode) {
  const ThemeWrap = ThemeProvider as ComponentType<{ children?: ReactNode }>;
  const ToastWrap = ToastProvider as ComponentType<{ children?: ReactNode }>;
  const AuthWrap = AuthProvider as ComponentType<{ children?: ReactNode }>;
  return renderToStaticMarkup(
    createElement(
      ThemeWrap,
      null,
      createElement(ToastWrap, null, createElement(AuthWrap, null, child))
    )
  );
}

function makeItem(
  id: string,
  item_type: MasterBankItem["item_type"],
  title: string,
  opts: Partial<MasterBankItem> = {}
): MasterBankItem {
  return {
    id,
    user_id: "user-stab-1",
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
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    ...opts,
  };
}

function makeResume(overrides: Partial<TailoredResume> = {}): TailoredResume {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    user_id: "user-stab-1",
    title: "CS Student Portfolio Resume",
    kind: "base",
    revision: 1,
    job_title: null,
    job_description: "",
    analysis_source: null,
    published: false,
    publication_mode: null,
    published_updated_at: null,
    template_id: "classic",
    spacing_mode: "auto",
    tailored_content: {
      ...SYNTHETIC_RESUME_FIXTURES.softwareEngineer,
      layout: { ...DEFAULT_RESUME_LAYOUT, font_size: 10.5, margin_mm: 14 },
    },
    diff_items: [],
    ats_score_before: null,
    ats_score_after: null,
    missing_skills: [],
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

const CS_JD = `Full-Stack Software Engineering Intern
Requirements:
- Strong knowledge of TypeScript, React, Next.js, and PostgreSQL
- Experience building REST APIs or web applications
- Currently pursuing B.Tech / B.E. in Computer Science or related field
- Familiarity with Git, automated testing, and cloud deployment`;

const BPO_MISMATCH_JD = `US Inbound Voice BPO Executive
Requirements:
- 3+ years of US Inbound Voice BPO experience mandatory
- Proven track record managing inbound voice customer escalations and CSAT KPIs
- Proficiency with Cisco Finesse and Salesforce Service Cloud CTI
- Permanent night shift`;

describe("V1 Production Stabilization — 20-Case Core Logic, Sync & Security Suite", () => {
  it("T01: No job description keeps jobMatch strictly null (never 0) and computes clean ATS + Quality scores", () => {
    const base = makeResume();
    const analysis = computeResumeAnalysis({
      resumeId: base.id,
      resumeVersion: base.revision,
      content: base.tailored_content,
      templateId: base.template_id,
      spacingMode: base.spacing_mode,
      jobDescription: "",
    });

    expect(analysis.jobMatch).toBeNull();
    expect(analysis.eligibility.status).toBe("not_evaluated");
    expect(analysis.atsCompatibility.score).toBeGreaterThanOrEqual(80);
    expect(analysis.resumeQuality.score).toBeGreaterThanOrEqual(65);

    const html = wrapProviders(createElement(AtsScorePanel, { resume: base }));
    expect(html).toContain("Add a job description to check job match.");
    expect(html).not.toContain("Estimated job match");
  });

  it("T02: Strong JD match yields Likely eligible without penalizing ATS Compatibility", () => {
    const studentContent = {
      ...emptyResume("Vinay Kumar"),
      contact: {
        full_name: "Vinay Kumar",
        email: "vinay@example.test",
        phone: "+91 62040 78366",
        location: "Kolkata, India",
        linkedin_url: "https://linkedin.com/in/heyvinay",
        github_url: "https://github.com/heyvinay-lab",
        portfolio_url: "https://portfolio.heyvinay.in",
      },
      summary:
        "B.Tech Computer Science student building full-stack React, Next.js, TypeScript, and PostgreSQL web applications with REST APIs and Git workflows.",
      projects: [
        makeItem("p1", "project", "Resume Buddy — Full-Stack Web App", {
          subtitle: "Next.js & PostgreSQL",
          start_date: "2025",
          end_date: "Present",
          bullets: [
            "Engineered React and TypeScript REST API endpoints backed by PostgreSQL.",
            "Added automated cloud deployment checks and end-to-end Vitest coverage.",
          ],
          tags: ["TypeScript", "React", "Next.js", "PostgreSQL", "Git"],
        }),
      ],
      education: [
        makeItem("e1", "education", "B.Tech in Computer Science", {
          subtitle: "Budge Budge Institute of Technology",
          start_date: "2023",
          end_date: "2027",
          is_current: true,
        }),
      ],
      skills: [
        makeItem("s1", "skill", "Languages", { tags: ["TypeScript", "JavaScript", "SQL"] }),
        makeItem("s2", "skill", "Frameworks", { tags: ["React", "Next.js", "PostgreSQL", "Git"] }),
      ],
    };

    const analysis = computeResumeAnalysis({
      content: studentContent,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: CS_JD,
    });

    expect(analysis.jobMatch).not.toBeNull();
    expect(analysis.jobMatch!.score).toBeGreaterThanOrEqual(70);
    expect(["likely_eligible", "potentially_eligible"]).toContain(
      analysis.eligibility.status
    );
    expect(analysis.atsCompatibility.score).toBeGreaterThanOrEqual(85);
  });

  it("T03: Mismatched BPO JD caps Job Match low & flags Low fit while preserving honest high ATS Compatibility", () => {
    const resume = makeResume({
      kind: "tailored",
      job_title: "US Inbound Voice BPO Executive",
      job_description: BPO_MISMATCH_JD,
      ats_score_after: 40, // Simulate legacy stale column value
    });

    const analysis = computeResumeAnalysis({
      resumeId: resume.id,
      resumeVersion: resume.revision,
      content: resume.tailored_content,
      templateId: resume.template_id,
      spacingMode: resume.spacing_mode,
      jobDescription: BPO_MISMATCH_JD,
    });

    expect(analysis.atsCompatibility.score).toBeGreaterThanOrEqual(85);
    expect(analysis.jobMatch).not.toBeNull();
    expect(analysis.jobMatch!.score).toBeLessThanOrEqual(48);
    expect(analysis.jobMatch!.cappedByMandatoryGaps).toBe(true);
    expect(analysis.eligibility.status).toBe("low_fit");
    expect(analysis.eligibility.missingMandatoryCount).toBeGreaterThan(0);

    // Ensure AtsScorePanel NEVER contradicts itself with "Estimated job match 100/100"
    const html = wrapProviders(createElement(AtsScorePanel, { resume }));
    expect(html).toContain("ATS Compatibility");
    expect(html).toContain("Job Match");
    expect(html).toContain("Low fit");
    expect(html).not.toContain("Estimated job match");
  });

  it("T04 & T05: Adding genuine matching experience increases Job Match cleanly while keeping honest caps", () => {
    const before = makeResume({
      kind: "tailored",
      job_description: CS_JD,
      tailored_content: {
        ...emptyResume("Rohan Verma"),
        contact: {
          full_name: "Rohan Verma",
          email: "rohan@example.test",
          phone: null,
          location: "Pune",
          linkedin_url: null,
          github_url: null,
          portfolio_url: null,
        },
        summary: "CS student exploring programming fundamentals.",
        education: [makeItem("edu-1", "education", "B.Tech CS", { start_date: "2023", end_date: "2027" })],
      },
    });
    const afterContent = {
      ...before.tailored_content,
      summary:
        "B.Tech Computer Science student experienced with TypeScript, React, Next.js, REST APIs, and PostgreSQL.",
      projects: [
        makeItem("p-new", "project", "API Studio", {
          start_date: "2025",
          end_date: "2026",
          bullets: ["Built TypeScript REST APIs with React, Next.js, and PostgreSQL using Git workflows."],
          tags: ["TypeScript", "React", "Next.js", "PostgreSQL", "Git"],
        }),
      ],
      skills: [
        makeItem("sk-1", "skill", "Stack", {
          tags: ["TypeScript", "React", "Next.js", "PostgreSQL", "Git"],
        }),
      ],
    };

    const aBefore = computeResumeAnalysis({
      content: before.tailored_content,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: CS_JD,
    });
    const aAfter = computeResumeAnalysis({
      content: afterContent,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: CS_JD,
      baselineContent: before.tailored_content,
    });

    expect(aAfter.jobMatch!.score).toBeGreaterThan(aBefore.jobMatch!.score);
    expect(aAfter.jobMatch!.baselineScore).toBe(aBefore.jobMatch!.score);
  });

  it("T06 & T07: Dashboard card scores and Studio analysis match (+/- 0) after edits across multiple resumes", () => {
    const resumeA = makeResume({
      id: "aaaa0000-0000-4000-8000-000000000001",
      kind: "base",
      job_description: "",
    });
    const syncedA = buildSyncedResumePersistencePayload({
      resumeId: resumeA.id,
      resumeVersion: 2,
      content: resumeA.tailored_content,
      templateId: resumeA.template_id,
      spacingMode: resumeA.spacing_mode,
    });
    const listItemA = {
      ...resumeA,
      revision: 2,
      tailored_content: undefined,
      analysis_snapshot: syncedA.analysis,
      ats_score_after: syncedA.atsScoreAfter,
    };

    const cardA = resolveDashboardCardScoreDisplay(listItemA);
    expect(cardA.atsCompatibilityScore).toBe(syncedA.analysis.atsCompatibility.score);
    expect(cardA.resumeQualityScore).toBe(syncedA.analysis.resumeQuality.score);
    expect(cardA.jobMatchScore).toBeNull();
    expect(resolveResumeAtsScore(listItemA)).toBe(syncedA.analysis.atsCompatibility.score);

    const resumeB = makeResume({
      id: "bbbb0000-0000-4000-8000-000000000002",
      kind: "tailored",
      job_title: "BPO Role",
      job_description: BPO_MISMATCH_JD,
      ats_score_after: 40, // Even if legacy DB column says 40, synced snapshot & card expose exact separated numbers!
    });
    const syncedB = buildSyncedResumePersistencePayload({
      resumeId: resumeB.id,
      resumeVersion: 4,
      content: resumeB.tailored_content,
      templateId: resumeB.template_id,
      spacingMode: resumeB.spacing_mode,
      jobDescription: resumeB.job_description,
    });
    const listItemB = {
      ...resumeB,
      revision: 4,
      tailored_content: undefined,
      analysis_snapshot: syncedB.analysis,
      ats_score_after: syncedB.atsScoreAfter,
    };
    const cardB = resolveDashboardCardScoreDisplay(listItemB);
    expect(cardB.atsCompatibilityScore).toBe(syncedB.analysis.atsCompatibility.score);
    expect(cardB.jobMatchScore).toBe(syncedB.analysis.jobMatch!.score);
    expect(cardB.missingMandatoryCount).toBe(syncedB.analysis.eligibility.missingMandatoryCount);
    expect(cardB.atsCompatibilityScore).not.toBe(40);
  });

  it("T08: Selective invalidation clears Job Match on JD removal without rebuilding ATS Compatibility unnecessarily", () => {
    const base = makeResume({ kind: "tailored", job_description: CS_JD });
    const withJd = computeResumeAnalysis({
      resumeId: base.id,
      resumeVersion: 1,
      content: base.tailored_content,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: CS_JD,
    });
    const attached = attachAnalysisSnapshot(base.tailored_content, withJd);

    const sameEverything = resolveResumeAnalysis({
      resumeId: base.id,
      resumeVersion: 1,
      content: attached,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: CS_JD,
    });
    expect(sameEverything.analyzedAt).toBe(withJd.analyzedAt);

    const removedJd = resolveResumeAnalysis({
      resumeId: base.id,
      resumeVersion: 1,
      content: attached,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: "",
    });
    expect(removedJd.jobMatch).toBeNull();
    expect(removedJd.eligibility.status).toBe("not_evaluated");
    expect(removedJd.atsCompatibility).toEqual(withJd.atsCompatibility);
  });

  it("T16: Public share projection strictly strips analysis_snapshot, tailoring_meta, and hidden/private fields", () => {
    const content = attachAnalysisSnapshot(
      {
        ...SYNTHETIC_RESUME_FIXTURES.softwareEngineer,
        tailoring_meta: { internalNote: "secret-tailor-meta" },
      },
      computeResumeAnalysis({
        content: SYNTHETIC_RESUME_FIXTURES.softwareEngineer,
        templateId: "classic",
        spacingMode: "auto",
        jobDescription: CS_JD,
      })
    );

    const publicDoc = projectPublication(
      {
        template_id: "classic",
        spacing_mode: "auto",
        tailored_content: content,
      },
      DEFAULT_PUBLICATION
    );

    expect(publicDoc.tailored_content.analysis_snapshot).toBeUndefined();
    expect(publicDoc.tailored_content.tailoring_meta).toBeUndefined();
    expect(JSON.stringify(publicDoc)).not.toContain("analysisEngineVersion");
    expect(JSON.stringify(publicDoc)).not.toContain("secret-tailor-meta");
  });

  it("T18: Empty / unpopulated profile never displays fabricated 85/98/0 scores", () => {
    const blank = makeResume({
      kind: "base",
      tailored_content: emptyResume("New Student"),
    });
    const card = resolveDashboardCardScoreDisplay(blank);
    expect(card.atsCompatibilityScore).toBeNull();
    expect(card.resumeQualityScore).toBeNull();
    expect(card.jobMatchScore).toBeNull();
    expect(card.statusTag).toBe("not_analyzed");
    expect(resolveResumeAtsScore(blank)).toBeNull();
  });

  it("T19: Student/fresher-fair ResumeQuality rewards strong academic projects without full-time work history penalty", () => {
    const fresherContent = {
      ...emptyResume("Ananya Sen"),
      contact: {
        full_name: "Ananya Sen",
        email: "ananya@example.test",
        phone: "+91 98765 43210",
        location: "Bengaluru, India",
        linkedin_url: "https://linkedin.com/in/ananya-sen",
        github_url: "https://github.com/ananya-sen",
        portfolio_url: null,
      },
      summary:
        "Computer Science undergraduate skilled in Python, TypeScript, and React with built open-source study planners and hackathon finalists.",
      experience: [],
      projects: [
        makeItem("pr-1", "project", "StudySync — Collaborative Note Platform", {
          start_date: "2025",
          end_date: "2026",
          bullets: [
            "Built real-time collaborative Markdown notes in React, TypeScript, and Supabase serving 120 campus students.",
            "Engineered keyboard shortcuts and offline sync queueing to eliminate study session data loss.",
          ],
          tags: ["React", "TypeScript", "Supabase"],
        }),
        makeItem("pr-2", "project", "CampusBus Tracker — Transit Alert App", {
          start_date: "2024",
          end_date: "2025",
          bullets: [
            "Designed mobile-friendly route arrival tables and REST webhook alerts cutting missed shuttles across 3 routes.",
            "Automated unit and accessibility validation in CI checks across 4 components.",
          ],
          tags: ["Python", "FastAPI", "PostgreSQL"],
        }),
      ],
      education: [
        makeItem("ed-1", "education", "B.Tech — Computer Science", {
          subtitle: "Institute of Engineering",
          start_date: "2023",
          end_date: "2027",
          metadata: { gpa_or_score: "8.7/10", year_label: "2027" },
        }),
      ],
      skills: [
        makeItem("sk-1", "skill", "Languages", { tags: ["TypeScript", "Python", "SQL"] }),
        makeItem("sk-2", "skill", "Frameworks & DB", { tags: ["React", "FastAPI", "PostgreSQL"] }),
      ],
    };

    const result = computeResumeAnalysis({
      content: fresherContent,
      templateId: "classic",
      spacingMode: "auto",
    });

    expect(result.resumeQuality.score).toBeGreaterThanOrEqual(82);
    expect(result.atsCompatibility.score).toBeGreaterThanOrEqual(85);
  });

  it("T20: Stale engine version or fingerprint mismatch automatically recalculates cleanly", () => {
    const base = makeResume({ kind: "tailored", job_description: CS_JD });
    const fresh = computeResumeAnalysis({
      resumeId: base.id,
      resumeVersion: 1,
      content: base.tailored_content,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: CS_JD,
    });

    // Simulate legacy v1 snapshot saved in DB
    const staleSnapshot = {
      ...fresh,
      analysisEngineVersion: "1.0.0-stale",
      atsCompatibility: { ...fresh.atsCompatibility, score: 42 },
    };
    expect(ANALYSIS_ENGINE_VERSION).toBe("2.0.0");

    const resolved = resolveResumeAnalysis({
      resumeId: base.id,
      resumeVersion: 2,
      content: attachAnalysisSnapshot(base.tailored_content, staleSnapshot),
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: CS_JD,
    });

    expect(resolved.analysisEngineVersion).toBe(ANALYSIS_ENGINE_VERSION);
    expect(resolved.atsCompatibility.score).toBe(fresh.atsCompatibility.score);
    expect(resolved.contentFingerprint).toBe(
      fingerprintContent(base.tailored_content, "classic", "auto")
    );
    expect(resolved.jobDescriptionFingerprint).toBe(fingerprintJobDescription(CS_JD));
  });

  it("T21 (ATS-01 parity): Studio calculation, persisted PATCH snapshot, and Dashboard card match +/- 0 across spacing & content edits", () => {
    const editedContent = {
      ...SYNTHETIC_RESUME_FIXTURES.softwareEngineer,
      layout: {
        ...DEFAULT_RESUME_LAYOUT,
        paperSize: "letter" as const,
        fontScale: 0.94,
      },
      summary:
        "Software Engineer experienced in TypeScript, React, Next.js, Node.js, PostgreSQL, and AWS production services.",
    };

    const studioAnalysis = computeResumeAnalysis({
      resumeId: "ats-parity-id",
      resumeVersion: 5,
      content: editedContent,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: CS_JD,
    });

    const patchPayload = buildSyncedResumePersistencePayload({
      resumeId: "ats-parity-id",
      resumeVersion: 6,
      content: editedContent,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: CS_JD,
    });

    const persistedRow = makeResume({
      id: "ats-parity-id",
      kind: "tailored",
      revision: 6,
      spacing_mode: "auto",
      job_description: CS_JD,
      tailored_content: patchPayload.tailoredContent,
      ats_score_before: 12,
      ats_score_after: 15, // legacy column intentionally ignored when v2.0 analysis_snapshot exists
    });

    const dashboardDisplay = resolveDashboardCardScoreDisplay(persistedRow);
    const resolvedInStudioAfterReload = resolveResumeAnalysis({
      resumeId: persistedRow.id,
      resumeVersion: persistedRow.revision,
      content: persistedRow.tailored_content,
      templateId: persistedRow.template_id,
      spacingMode: persistedRow.spacing_mode,
      jobDescription: persistedRow.job_description,
    });

    expect(patchPayload.atsScoreAfter).toBe(studioAnalysis.jobMatch?.score);
    expect(dashboardDisplay.atsCompatibilityScore).toBe(studioAnalysis.atsCompatibility.score);
    expect(dashboardDisplay.resumeQualityScore).toBe(studioAnalysis.resumeQuality.score);
    expect(dashboardDisplay.jobMatchScore).toBe(studioAnalysis.jobMatch?.score ?? null);
    expect(resolveResumeAtsScore(persistedRow)).toBe(studioAnalysis.atsCompatibility.score);
    expect(resolvedInStudioAfterReload.atsCompatibility.score).toBe(studioAnalysis.atsCompatibility.score);
    expect(resolvedInStudioAfterReload.resumeQuality.score).toBe(studioAnalysis.resumeQuality.score);
    expect(resolvedInStudioAfterReload.jobMatch?.score).toBe(studioAnalysis.jobMatch?.score);
  });
});

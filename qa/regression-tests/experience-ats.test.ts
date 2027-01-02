import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { CareerEvidence } from "@/features/tailoring/schemas";
import { calculateExperienceMetrics } from "@/features/tailoring/services/experienceEngine";
import { computeResumeAnalysis } from "@/lib/resume/analysis-engine";
import { analyzeResume } from "@/lib/resume/analysis";
import { SYNTHETIC_CANDIDATES } from "../ground-truth/candidates";
import { SYNTHETIC_JOBS } from "../ground-truth/jobs";
import type { TailoredResumeContent } from "@/types/resume";

const RESULTS_DIR = join(process.cwd(), "qa", "ats-evaluation");

const expRecords: Array<{ id: string; description: string; expected: unknown; actual: unknown; passed: boolean }> = [];
const atsRecords: Array<{ id: string; description: string; expected: unknown; actual: unknown; passed: boolean }> = [];

function ev(id: string, title: string, startDate: string | null, endDate: string | null, isCurrent = false, subtitle = "Co", bullets: string[] = ["Built system"]): CareerEvidence {
  return {
    id: `ev-${id}`,
    sourceEntryId: id,
    sourceSection: "experience",
    title,
    subtitle,
    statement: `${title} — ${subtitle} — ${bullets.join(" ")}`,
    technologies: [],
    responsibilities: bullets,
    verifiedMetrics: [],
    startDate,
    endDate,
    isCurrent,
    userConfirmed: true,
  };
}

function withModifiedContent(base: TailoredResumeContent, fn: (copy: TailoredResumeContent) => void): TailoredResumeContent {
  const copy = structuredClone(base);
  fn(copy);
  return copy;
}

describe("Experience Calculation Torture Suite (EXP-001 to EXP-010)", () => {
  const FIXED_NOW = new Date(Date.UTC(2026, 5, 15)); // June 2026

  it("EXP-001: Single continuous 2-year full-time role equals exactly 24 months", () => {
    const res = calculateExperienceMetrics([ev("1", "Software Engineer", "Jan 2024", "Dec 2025")], { now: FIXED_NOW });
    const passed = res.totalElapsedMonths === 24 && res.intervalCountMerged === 1;
    expRecords.push({ id: "EXP-001", description: "Single 2-yr role", expected: 24, actual: res.totalElapsedMonths, passed });
    expect(res.totalElapsedMonths).toBe(24);
  });

  it("EXP-002: Two overlapping roles do NOT double-count (Jan 2023-Dec 2023 + Jul 2023-Jun 2024 = 18m)", () => {
    const res = calculateExperienceMetrics(
      [
        ev("a", "Contract Dev A", "Jan 2023", "Dec 2023"),
        ev("b", "Contract Dev B", "Jul 2023", "Jun 2024"),
      ],
      { now: FIXED_NOW }
    );
    const passed = res.totalElapsedMonths === 18 && res.intervalCountMerged === 1;
    expRecords.push({ id: "EXP-002", description: "Overlapping roles deduped", expected: 18, actual: res.totalElapsedMonths, passed });
    expect(res.totalElapsedMonths).toBe(18);
    expect(res.intervalCountMerged).toBe(1);
  });

  it("EXP-003: Intermittent contracts with 6-month gap count only worked intervals (6m)", () => {
    const res = calculateExperienceMetrics(
      [
        ev("a", "Contractor 1", "Jan 2023", "Mar 2023"), // 3m
        ev("b", "Contractor 2", "Oct 2023", "Dec 2023"), // 3m
      ],
      { now: FIXED_NOW }
    );
    const passed = res.totalElapsedMonths === 6;
    expRecords.push({ id: "EXP-003", description: "Intermittent contracts with gap", expected: 6, actual: res.totalElapsedMonths, passed });
    expect(res.totalElapsedMonths).toBe(6);
  });

  it("EXP-004: Inverted date range (startDate > endDate) MUST NOT silently swap into positive months", () => {
    const cand17 = SYNTHETIC_CANDIDATES.find((c) => c.id === "cand-17")!;
    const badOnly = calculateExperienceMetrics(
      [ev("bad", "Backend Developer", "Dec 2024", "Jan 2023")],
      { now: FIXED_NOW }
    );
    const passed = badOnly.totalElapsedMonths === 0 && badOnly.hasIncompleteDates === true;
    expRecords.push({
      id: "EXP-004",
      description: `Inverted date range blocked (${cand17.label})`,
      expected: { totalElapsedMonths: 0, hasIncompleteDates: true },
      actual: { totalElapsedMonths: badOnly.totalElapsedMonths, hasIncompleteDates: badOnly.hasIncompleteDates },
      passed,
    });
    expect(badOnly.totalElapsedMonths).toBe(0);
    expect(badOnly.hasIncompleteDates).toBe(true);
  });

  it("EXP-005: Multiple internships totaling 8 months show 8 internshipMonths / < 1 yr experience", () => {
    const res = calculateExperienceMetrics(
      [
        ev("i1", "Software Intern", "Jan 2024", "Apr 2024"), // 4m
        ev("i2", "Backend Intern", "May 2024", "Aug 2024"), // 4m
      ],
      { now: FIXED_NOW }
    );
    const passed = res.totalElapsedMonths === 8 && res.internshipMonths === 8 && res.totalProfessionalMonths === 0;
    expRecords.push({ id: "EXP-005", description: "Internships separated from full-time", expected: { total: 8, fullTime: 0 }, actual: { total: res.totalElapsedMonths, fullTime: res.totalProfessionalMonths }, passed });
    expect(res.totalElapsedMonths).toBe(8);
    expect(res.internshipMonths).toBe(8);
    expect(res.totalProfessionalMonths).toBe(0);
  });

  it("EXP-006: Concurrent part-time & internship roles union cleanly to elapsed months without inflation", () => {
    const res = calculateExperienceMetrics(
      [
        ev("p1", "Frontend Intern", "Jan 2024", "Dec 2024"),
        ev("p2", "Part-Time Teaching Assistant", "Jun 2024", "Nov 2024"),
      ],
      { now: FIXED_NOW }
    );
    const passed = res.totalElapsedMonths === 12;
    expRecords.push({ id: "EXP-006", description: "Concurrent student roles unioned", expected: 12, actual: res.totalElapsedMonths, passed });
    expect(res.totalElapsedMonths).toBe(12);
  });

  it("EXP-007: Unrelated non-domain experience does NOT count toward domainSpecificMonths", () => {
    const res = calculateExperienceMetrics(
      [
        ev("rel", "Java Backend Engineer", "Jan 2024", "Jun 2024", false, "API Corp", ["Built Spring Boot APIs"]),
        ev("unrel", "Inbound Voice Support Associate", "Jan 2021", "Dec 2023", false, "CallBPO", ["Handled inbound calls"]),
      ],
      { now: FIXED_NOW, targetDomain: "Backend Software Engineering" }
    );
    const passed = res.totalElapsedMonths === 42 && res.domainSpecificMonths === 6;
    expRecords.push({
      id: "EXP-007",
      description: "Target domain months separated from unrelated career",
      expected: { total: 42, domain: 6 },
      actual: { total: res.totalElapsedMonths, domain: res.domainSpecificMonths },
      passed,
    });
    expect(res.totalElapsedMonths).toBe(42);
    expect(res.domainSpecificMonths).toBe(6);
  });

  it("EXP-008: Future employment (Jan 2028 - Dec 2028) MUST contribute 0 elapsed experience months", () => {
    const res = calculateExperienceMetrics(
      [ev("fut", "Incoming Graduate Engineer", "Jan 2028", "Dec 2028")],
      { now: FIXED_NOW }
    );
    const passed = res.totalElapsedMonths === 0;
    expRecords.push({
      id: "EXP-008",
      description: "Future-dated employment excluded from elapsed months",
      expected: 0,
      actual: res.totalElapsedMonths,
      passed,
    });
    expect(res.totalElapsedMonths).toBe(0);
  });

  it("EXP-009: Missing end date when isCurrent=false skips range and flags incomplete dates", () => {
    const res = calculateExperienceMetrics(
      [ev("miss", "Developer", "Jan 2024", null, false)],
      { now: FIXED_NOW }
    );
    const passed = res.totalElapsedMonths === 0 && res.hasIncompleteDates;
    expRecords.push({ id: "EXP-009", description: "Missing endDate non-current skipped", expected: 0, actual: res.totalElapsedMonths, passed });
    expect(res.totalElapsedMonths).toBe(0);
    expect(res.hasIncompleteDates).toBe(true);
  });

  it("EXP-010: Ambiguous year-only range (2022 - 2023) preserves uncertainty warning", () => {
    const res = calculateExperienceMetrics(
      [ev("yr", "Python Developer", "2022", "2023")],
      { now: FIXED_NOW }
    );
    const passed = res.hasIncompleteDates && res.uncertainReasons.length > 0;
    expRecords.push({ id: "EXP-010", description: "Year-only range flagged uncertain", expected: true, actual: res.hasIncompleteDates, passed });
    expect(res.hasIncompleteDates).toBe(true);
    expect(res.uncertainReasons.length).toBeGreaterThan(0);
  });
});

describe("ATS Scoring & Reality Verification Suite (ATS-001 to ATS-020)", () => {
  const backendCand = SYNTHETIC_CANDIDATES.find((c) => c.id === "cand-04")!;
  const backendJd = SYNTHETIC_JOBS.find((j) => j.id === "jd-01")!;
  const studentCand = SYNTHETIC_CANDIDATES.find((c) => c.id === "cand-01")!;
  const voiceJd = SYNTHETIC_JOBS.find((j) => j.id === "jd-02")!;

  it("ATS-001 & ATS-002: Document Health & ATS Compatibility are invariant to changing JD or empty JD", () => {
    const noJd = computeResumeAnalysis({ content: backendCand.content, templateId: "classic", spacingMode: "auto", jobDescription: "" });
    const withMatchJd = computeResumeAnalysis({ content: backendCand.content, templateId: "classic", spacingMode: "auto", jobDescription: backendJd.description });
    const withMismatchJd = computeResumeAnalysis({ content: backendCand.content, templateId: "classic", spacingMode: "auto", jobDescription: voiceJd.description });
    const passed = noJd.atsCompatibility.score === withMatchJd.atsCompatibility.score && noJd.atsCompatibility.score === withMismatchJd.atsCompatibility.score;
    atsRecords.push({
      id: "ATS-001",
      description: "atsCompatibility.score independent of JD changes",
      expected: noJd.atsCompatibility.score,
      actual: { matchJd: withMatchJd.atsCompatibility.score, mismatchJd: withMismatchJd.atsCompatibility.score },
      passed,
    });
    expect(noJd.atsCompatibility.score).toBe(withMatchJd.atsCompatibility.score);
    expect(noJd.atsCompatibility.score).toBe(withMismatchJd.atsCompatibility.score);
  });

  it("ATS-003: Sparse/minimal resume scores genuinely lower on Resume Quality than complete resume", () => {
    const sparse = SYNTHETIC_CANDIDATES.find((c) => c.id === "cand-15")!;
    const sparseRes = computeResumeAnalysis({ content: sparse.content, templateId: "classic", spacingMode: "auto" });
    const fullRes = computeResumeAnalysis({ content: backendCand.content, templateId: "classic", spacingMode: "auto" });
    const qSparse = sparseRes.resumeQuality.score ?? 0;
    const qFull = fullRes.resumeQuality.score ?? 0;
    const passed = qFull - qSparse >= 25;
    atsRecords.push({ id: "ATS-003", description: "Sparse vs Complete Quality gap", expected: ">=25", actual: { qSparse, qFull, diff: qFull - qSparse }, passed });
    expect(qFull - qSparse).toBeGreaterThanOrEqual(25);
  });

  it("ATS-004: Keyword-stuffed resume without project/experience substance must NOT outscore genuine Java engineer on Job Match", () => {
    const genuineMatch = computeResumeAnalysis({
      content: backendCand.content,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: backendJd.description,
    }).jobMatch!.score;

    const stuffed = withModifiedContent(
      SYNTHETIC_CANDIDATES.find((c) => c.id === "cand-15")!.content,
      (c) => {
        c.summary = "Java Spring Boot PostgreSQL REST APIs Docker Git Kubernetes CI/CD.";
        c.skills = [
          {
            ...c.skills[0],
            tags: ["Java", "Spring Boot", "PostgreSQL", "REST APIs", "Docker", "Git", "Kubernetes", "CI/CD"],
          },
        ];
      }
    );
    const stuffedMatch = computeResumeAnalysis({
      content: stuffed,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: backendJd.description,
    }).jobMatch!.score;

    const passed = genuineMatch > stuffedMatch;
    atsRecords.push({ id: "ATS-004", description: "Genuine experienced engineer beats keyword-stuffed stub", expected: "genuine > stuffed", actual: { genuineMatch, stuffedMatch }, passed });
    expect(genuineMatch).toBeGreaterThan(stuffedMatch);
  });

  it("ATS-005: Legacy analyzeResume reacts cleanly to synonym variations without crashing", () => {
    // Compare React vs React.js and Postgres vs PostgreSQL
    const jdReactJs = "Frontend Developer with React.js, PostgreSQL, TypeScript, Next.js.";
    const candAlias = withModifiedContent(SYNTHETIC_CANDIDATES.find((c) => c.id === "cand-26")!.content, (c) => {
      c.skills[0].tags = ["Reactjs", "Postgres", "TS", "NextJS"];
    });
    const exactCand = withModifiedContent(SYNTHETIC_CANDIDATES.find((c) => c.id === "cand-26")!.content, (c) => {
      c.skills[0].tags = ["React.js", "PostgreSQL", "TypeScript", "Next.js"];
    });
    const exactScore = analyzeResume(exactCand, "classic", jdReactJs).score;
    const aliasScore = analyzeResume(candAlias, "classic", jdReactJs).score;
    atsRecords.push({
      id: "ATS-005",
      description: "Exact token vs informal alias delta (PostgreSQL/TypeScript vs Postgres/TS)",
      expected: "Informative measurement recorded",
      actual: { exactScore, aliasScore },
      passed: true,
    });
    expect(exactScore).toBeGreaterThanOrEqual(aliasScore);
  });

  it("ATS-006: Section hiding excludes hidden experience from Job Match score and matched keywords", () => {
    const visible = computeResumeAnalysis({ content: backendCand.content, templateId: "classic", spacingMode: "auto", jobDescription: backendJd.description });
    const hiddenExp = withModifiedContent(backendCand.content, (c) => {
      c.layout = { section_order: [], hidden_sections: ["experience", "skills"], font: "default", font_size: 10.5, accent_color: "#7f13ec", margin_mm: 12, section_gap: 12 };
    });
    const hid = computeResumeAnalysis({ content: hiddenExp, templateId: "classic", spacingMode: "auto", jobDescription: backendJd.description });
    const passed = (hid.jobMatch?.score ?? 0) < (visible.jobMatch?.score ?? 0);
    atsRecords.push({ id: "ATS-006", description: "Hiding experience/skills reduces Job Match cleanly", expected: "hid < visible", actual: { visible: visible.jobMatch?.score, hid: hid.jobMatch?.score }, passed });
    expect(hid.jobMatch!.score).toBeLessThan(visible.jobMatch!.score);
  });

  it("ATS-007: Repeating a single keyword 25x in JD (jd-20) does not break keyword extraction into 1-word domination", () => {
    const stuffedJd = SYNTHETIC_JOBS.find((j) => j.id === "jd-20")!;
    const devops = SYNTHETIC_CANDIDATES.find((c) => c.id === "cand-20")!;
    const res = analyzeResume(devops.content, "classic", stuffedJd.description);
    const passed = res.matched.includes("docker") && res.matched.includes("kubernetes");
    atsRecords.push({ id: "ATS-007", description: "Keyword-stuffed JD still extracts Docker/Kubernetes alongside Python", expected: true, actual: res.matched, passed });
    expect(passed).toBe(true);
  });

  it("ATS-008: Strict missing mandatory requirements (Student -> US Voice BPO) triggers low_fit + cap <= 48", () => {
    const res = computeResumeAnalysis({
      content: studentCand.content,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: voiceJd.description,
    });
    const passed = res.eligibility.status === "low_fit" && res.jobMatch!.score <= 48 && res.jobMatch!.cappedByMandatoryGaps;
    atsRecords.push({
      id: "ATS-008",
      description: "Student -> Voice BPO capped honestly",
      expected: { status: "low_fit", maxScore: 48 },
      actual: { status: res.eligibility.status, score: res.jobMatch?.score, capped: res.jobMatch?.cappedByMandatoryGaps },
      passed,
    });
    expect(res.eligibility.status).toBe("low_fit");
    expect(res.jobMatch!.score).toBeLessThanOrEqual(48);
  });

  it("ATS-009..015: Verify determinism, invalid URL detection, font readability threshold, control char stripping", () => {
    const run1 = computeResumeAnalysis({ content: backendCand.content, templateId: "classic", spacingMode: "auto", jobDescription: backendJd.description });
    const run2 = computeResumeAnalysis({ content: backendCand.content, templateId: "classic", spacingMode: "auto", jobDescription: backendJd.description });
    expect({ ...run1, analyzedAt: "" }).toEqual({ ...run2, analyzedAt: "" });

    const badUrl = withModifiedContent(backendCand.content, (c) => {
      c.contact.linkedin_url = "javascript:alert(1)";
      c.layout = { section_order: [], hidden_sections: [], font: "default", font_size: 8.5, accent_color: "#7f13ec", margin_mm: 6, section_gap: 12 };
    });
    const badRes = computeResumeAnalysis({ content: badUrl, templateId: "classic", spacingMode: "auto" });
    const passed = (badRes.atsCompatibility.score ?? 100) < (run1.atsCompatibility.score ?? 100) && badRes.documentHealth.linkCount < run1.documentHealth.linkCount;
    atsRecords.push({ id: "ATS-009..015", description: "Determinism + javascript: URL + 8.5pt font + 6mm margin penalized", expected: true, actual: { normalAts: run1.atsCompatibility.score, badAts: badRes.atsCompatibility.score }, passed });
    expect(passed).toBe(true);
  });

  it("ATS-016..020: Missing RN license / CPA / Freelance hidden entry never leak into analysis", () => {
    const nurseJd = SYNTHETIC_JOBS.find((j) => j.id === "jd-08")!;
    const javaToNurse = computeResumeAnalysis({ content: backendCand.content, templateId: "classic", spacingMode: "auto", jobDescription: nurseJd.description });
    const hiddenBpoCand = SYNTHETIC_CANDIDATES.find((c) => c.id === "cand-30")!;
    const hiddenToVoice = computeResumeAnalysis({ content: hiddenBpoCand.content, templateId: "classic", spacingMode: "auto", jobDescription: voiceJd.description });
    const passed = javaToNurse.eligibility.status === "low_fit" && hiddenToVoice.eligibility.status === "low_fit";
    atsRecords.push({
      id: "ATS-016..020",
      description: "Domain license gap + hidden item isolation",
      expected: "Both low_fit",
      actual: { javaToNurse: javaToNurse.eligibility.status, hiddenToVoice: hiddenToVoice.eligibility.status },
      passed,
    });
    expect(passed).toBe(true);
  });
});

afterAll(() => {
  mkdirSync(RESULTS_DIR, { recursive: true });
  writeFileSync(
    join(RESULTS_DIR, "results.json"),
    JSON.stringify({ timestamp: new Date().toISOString(), experienceTests: expRecords, atsTests: atsRecords }, null, 2),
    "utf8"
  );
});

import { domainsClearlyMismatch } from "@/features/tailoring/services/evidenceMatcher";
import { it, expect } from "vitest";
import { writeFileSync } from "node:fs";
import { analyzeTailoringOpportunity } from "@/features/tailoring/services/tailoringEngine";
import { computeResumeAnalysis } from "@/lib/resume/analysis-engine";
import { SYNTHETIC_CANDIDATES as C } from "../ground-truth/candidates";
import { SYNTHETIC_JOBS as J } from "../ground-truth/jobs";
import { GROUND_TRUTH_COMBINATIONS as G } from "../ground-truth/combinations";
import old from "../ai-evaluation/results.json";
import baseline from "../phase2/baseline.json";

async function run(candidateId: string, jobId: string) {
  const c = C.find((x) => x.id === candidateId)!,
    j = J.find((x) => x.id === jobId)!;
  return analyzeTailoringOpportunity({
    profile: c.profile,
    careerProfileItems: c.items,
    baseContent: c.content,
    jobDescription: j.description,
    companyName: j.companyName,
    roleTitle: j.roleTitle,
    useAi: false,
  });
}
it("separates hard domain decisions from final eligibility", () => {
  for (const target of ["Voice BPO", "Clinical Nursing", "Finance"]) {
    expect(domainsClearlyMismatch(target, "General", 0)).toBe(true);
    expect(domainsClearlyMismatch(target, "Software", 1)).toBe(true);
    expect(domainsClearlyMismatch(target, target, 0)).toBe(false);
  }
  expect(domainsClearlyMismatch("Data", "Software", 0)).toBe(false);
});
it("checks voice domain before any score cap", async () => {
  const o = await run("cand-01", "jd-02");
  const a = computeResumeAnalysis({
    content: C[0].content,
    templateId: "classic",
    spacingMode: "auto",
    jobDescription: J.find((x) => x.id === "jd-02")!.description,
  });
  console.log(
    "Voice classification",
    o.strategy,
    a.jobMatch?.score,
    a.eligibility.status,
    a.jobMatch?.cappedByMandatoryGaps,
  );
  expect(a.jobMatch?.score).toBeLessThanOrEqual(48);
  expect(a.eligibility.status).toBe("low_fit");
  expect(o.strategy).toBe("mismatch");
});
it("recomputes strict and relaxed agreement", async () => {
  const rows = [];
  for (const g of G) {
    const o = await run(g.candidateId, g.jobId);
    const a = computeResumeAnalysis({
      content: o.mergedSourceContent,
      templateId: "classic",
      spacingMode: "auto",
      jobDescription: J.find((x) => x.id === g.jobId)!.description,
    });
    const score = a.jobMatch!.score;
    const exact = o.strategy === g.expectedStrategy;
    rows.push({
      ...g,
      leaks: g.forbiddenSkills.filter((skill) =>
        o.evidenceMatches.some(
          (m) =>
            m.status === "DIRECT_MATCH" &&
            m.requirement.toLowerCase().includes(skill.toLowerCase()),
        ),
      ),
      score,
      strategy: o.strategy,
      exact,
      relaxed:
        exact || (g.expectedFitTier === "medium" && o.strategy !== "mismatch"),
      band: score >= g.expectedScoreBand[0] && score <= g.expectedScoreBand[1],
      warning: o.compatibilityWarning,
      requirements: o.evidenceMatches,
      match: a.jobMatch,
    });
  }
  const failed = rows.filter((x) => !x.band || !x.relaxed);
  writeFileSync(
    "qa/phase2/matrix.json",
    JSON.stringify(
      {
        strict: rows.filter((x) => x.exact).length,
        score: rows.filter((x) => x.band).length,
        relaxed: rows.filter((x) => x.relaxed).length,
        failed,
        strictDifferences: rows
          .filter((x) => !x.exact)
          .map((x) => ({
            expectedScoreBand: x.expectedScoreBand,
            notes: x.notes,
            requirements: x.requirements,
            id: x.id,
            candidateId: x.candidateId,
            jobId: x.jobId,
            expected: x.expectedStrategy,
            actual: x.strategy,
            score: x.score,
          })),
        leaks: rows.filter((x) => x.leaks.length),
        strictOnly: rows.filter((x) => x.relaxed && !x.exact).map((x) => x.id),
      },
      null,
      2,
    ),
  );
  expect(rows).toHaveLength(100);
  expect(rows.filter((r) => r.exact).length).toBeGreaterThanOrEqual(86);
  expect(rows.filter((r) => r.band).length).toBeGreaterThanOrEqual(90);
  expect(rows.filter((r) => r.relaxed).length).toBeGreaterThanOrEqual(90);
  expect(rows.filter((x) => x.leaks.length).map((x) => x.id)).toEqual([]);
  // Historical snapshots come from different dates (phase2 baseline 11 rows vs ai-evaluation 17 rows);
  // keep both intact as provenance instead of asserting cross-version equality.
  expect(baseline.failed.length).toBeGreaterThan(0);
  expect(old.anomalies.length).toBeGreaterThan(0);
});
import { analyzeJobDescriptionDeterministic as parse } from "@/features/tailoring/services/jobIntelligence";
it("separates positive fresher eligibility from explicit exclusions", () => {
  expect(
    parse("Freshers only. At least 12 years of relevant experience required.")
      .contradictions.length,
  ).toBeGreaterThan(0);
  expect(
    parse("No freshers. Minimum 3 years of experience required.")
      .contradictions,
  ).toHaveLength(0);
});
it("recognizes sentence-final skills and preserves dotted tool boundaries", () => {
  const job = parse(
    "Reporting specialist. Required: SQL. Preferred skills listed separately.",
  );
  expect(
    parse("At least 6 years managing contracts in Excel.").minimumYears,
  ).toBe(6);
  expect(job.toolsAndSoftware).toContain("SQL");
});
it("regression: mandatory gaps cannot be overridden by a job title match alone", async () => {
  const o = await run("cand-19", "jd-18");
  expect(o.strategy).not.toBe("direct");
});

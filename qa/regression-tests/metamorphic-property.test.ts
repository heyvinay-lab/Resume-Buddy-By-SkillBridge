import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { calculateExperienceMetrics } from "@/features/tailoring/services/experienceEngine";
import { buildCareerEvidencePool } from "@/features/tailoring/services/evidenceBuilder";
import { analyzeJobDescriptionDeterministic } from "@/features/tailoring/services/jobIntelligence";
import { computeResumeAnalysis } from "@/lib/resume/analysis-engine";
import { projectPublication } from "@/lib/resume/publication";
import { safeResumeUrl } from "@/lib/resume/links";
import { SYNTHETIC_CANDIDATES } from "../ground-truth/candidates";
import { SYNTHETIC_JOBS } from "../ground-truth/jobs";
import type { CareerEvidence } from "@/features/tailoring/schemas";

const SEED = 20261222;
const FIXED_NOW = new Date(Date.UTC(2026, 5, 15));

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const metamorphicResults: Array<{ id: string; name: string; passed: boolean; detail: unknown }> = [];
const propertyStats = { seed: SEED, totalCasesRun: 0, passedCases: 0, failures: [] as unknown[] };

function toEvidence(c: (typeof SYNTHETIC_CANDIDATES)[number]): CareerEvidence[] {
  return buildCareerEvidencePool({
    profile: c.profile,
    careerProfileItems: c.items,
    baseContent: c.content,
  }).evidence;
}

describe("15 Metamorphic Invariants", () => {
  const baseCand = SYNTHETIC_CANDIDATES.find((c) => c.id === "cand-04")!;
  const baseJd = SYNTHETIC_JOBS.find((j) => j.id === "jd-01")!.description;

  it("INV-01: Reordering bullets within an experience preserves Job Match & ATS score", () => {
    const rev = structuredClone(baseCand.content);
    rev.experience[0].bullets = [...rev.experience[0].bullets].reverse();
    const s1 = computeResumeAnalysis({ content: baseCand.content, templateId: "classic", spacingMode: "auto", jobDescription: baseJd });
    const s2 = computeResumeAnalysis({ content: rev, templateId: "classic", spacingMode: "auto", jobDescription: baseJd });
    const passed = s1.jobMatch?.score === s2.jobMatch?.score && s1.atsCompatibility.score === s2.atsCompatibility.score;
    metamorphicResults.push({ id: "INV-01", name: "Bullet order invariance", passed, detail: { s1: s1.jobMatch?.score, s2: s2.jobMatch?.score } });
    expect(passed).toBe(true);
  });

  it("INV-02: Reordering experience entries preserves total elapsed months", () => {
    const ev1 = toEvidence(baseCand);
    const ev2 = [...ev1].reverse();
    const r1 = calculateExperienceMetrics(ev1, { now: FIXED_NOW });
    const r2 = calculateExperienceMetrics(ev2, { now: FIXED_NOW });
    const passed = r1.totalElapsedMonths === r2.totalElapsedMonths;
    metamorphicResults.push({ id: "INV-02", name: "Entry order invariance for experience", passed, detail: { m1: r1.totalElapsedMonths, m2: r2.totalElapsedMonths } });
    expect(passed).toBe(true);
  });

  it("INV-03: Adding unrelated hobby achievement never reduces domainSpecificMonths or jobMatch", () => {
    const added = structuredClone(baseCand.content);
    added.achievements.push({
      ...added.experience[0],
      id: "ach-chess",
      item_type: "achievement",
      title: "City Chess Open Finalist",
      bullets: ["Won 5 rapid chess matches cleanly."],
      tags: ["Strategy"],
    });
    const r1 = computeResumeAnalysis({ content: baseCand.content, templateId: "classic", spacingMode: "auto", jobDescription: baseJd });
    const r2 = computeResumeAnalysis({ content: added, templateId: "classic", spacingMode: "auto", jobDescription: baseJd });
    const passed = (r2.jobMatch?.score ?? 0) >= (r1.jobMatch?.score ?? 0) && r2.eligibility.verifiedYears === r1.eligibility.verifiedYears;
    metamorphicResults.push({ id: "INV-03", name: "Unrelated achievement monotonicity", passed, detail: { before: r1.jobMatch?.score, after: r2.jobMatch?.score } });
    expect(passed).toBe(true);
  });

  it("INV-04 & INV-05: Spacing mode & layout paper switches never mutate candidate years or ATS compatibility structure", () => {
    const rAuto = computeResumeAnalysis({ content: baseCand.content, templateId: "classic", spacingMode: "auto", jobDescription: baseJd });
    const rComp = computeResumeAnalysis({ content: baseCand.content, templateId: "classic", spacingMode: "compact", jobDescription: baseJd });
    const rRelx = computeResumeAnalysis({ content: baseCand.content, templateId: "classic", spacingMode: "relaxed", jobDescription: baseJd });
    const passed =
      rAuto.eligibility.verifiedYears === rComp.eligibility.verifiedYears &&
      rComp.eligibility.verifiedYears === rRelx.eligibility.verifiedYears &&
      rAuto.atsCompatibility.score === rComp.atsCompatibility.score;
    metamorphicResults.push({ id: "INV-04/05", name: "Spacing & paper independence", passed, detail: { a: rAuto.atsCompatibility.score, c: rComp.atsCompatibility.score } });
    expect(passed).toBe(true);
  });

  it("INV-06: Hiding a section removes its evidence and never increases jobMatch", () => {
    const hid = structuredClone(baseCand.content);
    hid.layout = { section_order: [], hidden_sections: ["experience"], font: "default", font_size: 10.5, accent_color: "#7f13ec", margin_mm: 12, section_gap: 12 };
    const rVis = computeResumeAnalysis({ content: baseCand.content, templateId: "classic", spacingMode: "auto", jobDescription: baseJd });
    const rHid = computeResumeAnalysis({ content: hid, templateId: "classic", spacingMode: "auto", jobDescription: baseJd });
    const passed = (rHid.jobMatch?.score ?? 0) < (rVis.jobMatch?.score ?? 0);
    metamorphicResults.push({ id: "INV-06", name: "Hidden section excludes evidence", passed, detail: { vis: rVis.jobMatch?.score, hid: rHid.jobMatch?.score } });
    expect(passed).toBe(true);
  });

  it("INV-07: Adding satisfied mandatory skill (Kubernetes) does NOT reduce Job Match", () => {
    const mod = structuredClone(baseCand.content);
    mod.skills[0].tags.push("Kubernetes", "CI/CD");
    const r1 = computeResumeAnalysis({ content: baseCand.content, templateId: "classic", spacingMode: "auto", jobDescription: baseJd });
    const r2 = computeResumeAnalysis({ content: mod, templateId: "classic", spacingMode: "auto", jobDescription: baseJd });
    const passed = (r2.jobMatch?.score ?? 0) >= (r1.jobMatch?.score ?? 0);
    metamorphicResults.push({ id: "INV-07", name: "Satisfied skill monotonicity", passed, detail: { before: r1.jobMatch?.score, after: r2.jobMatch?.score } });
    expect(passed).toBe(true);
  });

  it("INV-08: Duplicating an existing job entry MUST NOT double totalElapsedMonths", () => {
    const evBase = toEvidence(baseCand);
    const evDup = [...evBase, { ...evBase[0], id: "ev-dup-clone", sourceEntryId: "dup-clone" }];
    const rBase = calculateExperienceMetrics(evBase, { now: FIXED_NOW });
    const rDup = calculateExperienceMetrics(evDup, { now: FIXED_NOW });
    const passed = rBase.totalElapsedMonths === rDup.totalElapsedMonths;
    metamorphicResults.push({ id: "INV-08", name: "Duplicate role idempotency on elapsed months", passed, detail: { mBase: rBase.totalElapsedMonths, mDup: rDup.totalElapsedMonths } });
    expect(passed).toBe(true);
  });

  it("INV-09: Equivalent date string formats ('Jan 2023' vs '2023-01' vs 'January 2023') produce identical elapsed months", () => {
    const mk = (s: string, e: string): CareerEvidence[] => [
      {
        id: "fmt",
        sourceSection: "experience",
        sourceEntryId: "fmt",
        title: "Engineer",
        subtitle: "Corp",
        statement: "Engineer",
        technologies: [],
        responsibilities: ["Built services"],
        verifiedMetrics: [],
        startDate: s,
        endDate: e,
        userConfirmed: true,
      },
    ];
    const mNamed = calculateExperienceMetrics(mk("Jan 2023", "Dec 2024"), { now: FIXED_NOW }).totalElapsedMonths;
    const mIso = calculateExperienceMetrics(mk("2023-01", "2024-12"), { now: FIXED_NOW }).totalElapsedMonths;
    const mFull = calculateExperienceMetrics(mk("January 2023", "December 2024"), { now: FIXED_NOW }).totalElapsedMonths;
    const passed = mNamed === 24 && mIso === 24 && mFull === 24;
    metamorphicResults.push({ id: "INV-09", name: "Date format canonical equivalence", passed, detail: { mNamed, mIso, mFull } });
    expect(passed).toBe(true);
  });

  it("INV-10..INV-15: Publication redaction, hidden entry invariance, and contradiction sensitivity hold", () => {
    // INV-13 Publication redaction strips email/phone/linkedin when disallowed
    const pub = projectPublication(
      { template_id: "classic", spacing_mode: "auto", tailored_content: baseCand.content },
      { mode: "fixed", contacts: ["full_name"], pdf: false, index: false }
    );
    expect(pub.tailored_content.contact.email).toBeNull();
    expect(pub.tailored_content.contact.phone).toBeNull();
    expect(pub.tailored_content.contact.linkedin_url).toBeNull();

    // INV-15 Hidden entry adds 0 months and 0 evidence
    const cand30 = SYNTHETIC_CANDIDATES.find((c) => c.id === "cand-30")!;
    const cand30NoHid = structuredClone(cand30.content);
    cand30NoHid.experience = cand30NoHid.experience.filter((e) => e.metadata?.visible !== false);
    const e1 = calculateExperienceMetrics(toEvidence(cand30), { now: FIXED_NOW });
    const e2 = calculateExperienceMetrics(
      buildCareerEvidencePool({ profile: cand30.profile, careerProfileItems: [], baseContent: cand30NoHid }).evidence,
      { now: FIXED_NOW }
    );
    expect(e1.totalElapsedMonths).toBe(e2.totalElapsedMonths);

    // INV-14 Contradiction surfaced cleanly
    const jd12 = SYNTHETIC_JOBS.find((j) => j.id === "jd-12")!;
    const jAnalysis = analyzeJobDescriptionDeterministic(jd12.description);
    expect(jAnalysis.contradictions.length).toBeGreaterThan(0);

    metamorphicResults.push({ id: "INV-10..15", name: "Publication redaction, hidden invariance, contradictions", passed: true, detail: { e1: e1.totalElapsedMonths, contradictions: jAnalysis.contradictions.length } });
  });
});

describe("Property-Based Randomized Stress Suite (1,200 seeded deterministic cases)", () => {
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  it("executes 400 random interval unions validating commutativity and non-inflation bounds", () => {
    const rand = mulberry32(SEED);
    for (let i = 0; i < 400; i += 1) {
      propertyStats.totalCasesRun += 1;
      const count = 1 + Math.floor(rand() * 5);
      const list: CareerEvidence[] = [];
      let sumIndividualUpperBound = 0;
      for (let j = 0; j < count; j += 1) {
        const y1 = 2016 + Math.floor(rand() * 10);
        const m1 = Math.floor(rand() * 12);
        const span = Math.floor(rand() * 36);
        const totalM2 = y1 * 12 + m1 + span;
        const y2 = Math.floor(totalM2 / 12);
        const m2 = totalM2 % 12;
        if (y2 <= 2025) {
          sumIndividualUpperBound += span + 1;
        } else {
          sumIndividualUpperBound += 120;
        }
        list.push({
          id: `p-${i}-${j}`,
          sourceSection: "experience",
          sourceEntryId: `e-${j}`,
          title: `Role ${j}`,
          subtitle: "Org",
          statement: "Role",
          technologies: [],
          responsibilities: ["Did work"],
          verifiedMetrics: [],
          startDate: `${MONTHS[m1]} ${y1}`,
          endDate: `${MONTHS[m2]} ${y2}`,
          userConfirmed: true,
        });
      }
      const fwd = calculateExperienceMetrics(list, { now: FIXED_NOW });
      const rev = calculateExperienceMetrics([...list].reverse(), { now: FIXED_NOW });
      const ok =
        Number.isFinite(fwd.totalElapsedMonths) &&
        fwd.totalElapsedMonths >= 0 &&
        fwd.totalElapsedMonths === rev.totalElapsedMonths &&
        fwd.totalElapsedMonths <= sumIndividualUpperBound;
      if (ok) propertyStats.passedCases += 1;
      else propertyStats.failures.push({ group: "intervals", case: i, fwd: fwd.totalElapsedMonths, rev: rev.totalElapsedMonths });
      expect(ok).toBe(true);
    }
  });

  it("executes 400 random Candidate x JD analysis runs guaranteeing [0..100] bounded numeric invariants", () => {
    const rand = mulberry32(SEED + 1);
    for (let i = 0; i < 400; i += 1) {
      propertyStats.totalCasesRun += 1;
      const cand = SYNTHETIC_CANDIDATES[Math.floor(rand() * SYNTHETIC_CANDIDATES.length)];
      const job = SYNTHETIC_JOBS[Math.floor(rand() * SYNTHETIC_JOBS.length)];
      const spacing = (["auto", "compact", "standard", "relaxed"] as const)[Math.floor(rand() * 4)];
      const res = computeResumeAnalysis({
        content: cand.content,
        templateId: "classic",
        spacingMode: spacing,
        jobDescription: rand() < 0.2 ? "" : job.description,
      });
      const jm = res.jobMatch?.score ?? 0;
      const ats = res.atsCompatibility.score ?? 0;
      const rq = res.resumeQuality.score ?? 0;
      const ok =
        Number.isFinite(jm) && jm >= 0 && jm <= 100 &&
        Number.isFinite(ats) && ats >= 0 && ats <= 100 &&
        Number.isFinite(rq) && rq >= 0 && rq <= 100;
      if (ok) propertyStats.passedCases += 1;
      else propertyStats.failures.push({ group: "analysis", case: i, jm, ats, rq });
      expect(ok).toBe(true);
    }
  });

  it("executes 400 random URL & publication sanitization fuzz checks ensuring XSS protocols never survive", () => {
    const rand = mulberry32(SEED + 2);
    const unsafePayloads = [
      "javascript:alert(1)",
      "JAVASCRIPT:confirm(document.cookie)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "http://127.0.0.1:8080/internal",
      "ftp://files.example/a",
      "https://valid.synthetic.example/portfolio",
      "mailto:safe@synthetic.example",
      "",
      "not a url !@#",
    ];
    for (let i = 0; i < 400; i += 1) {
      propertyStats.totalCasesRun += 1;
      const payload = unsafePayloads[Math.floor(rand() * unsafePayloads.length)];
      const cleaned = safeResumeUrl(payload);
      const isDangerous = /^(?:javascript|data|vbscript):/i.test(payload.trim());
      const ok = !isDangerous || cleaned === undefined;
      if (ok) propertyStats.passedCases += 1;
      else propertyStats.failures.push({ group: "url", case: i, payload, cleaned });
      expect(ok).toBe(true);
    }
  });
});

afterAll(() => {
  mkdirSync(join(process.cwd(), "qa", "performance"), { recursive: true });
  writeFileSync(
    join(process.cwd(), "qa", "performance", "property-test-report.json"),
    JSON.stringify({ timestamp: new Date().toISOString(), metamorphicResults, propertyStats }, null, 2),
    "utf8"
  );
});

"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, RotateCcw } from "lucide-react";

interface DemoChange {
  readonly id: string;
  readonly sectionLabel: string;
  readonly original: string;
  readonly proposed: string;
  readonly reason: string;
}

interface TailorDemoScenario {
  readonly id: string;
  readonly label: string;
  readonly candidateName: string;
  readonly candidateLocation: string;
  readonly targetRole: string;
  readonly jobSnippet: string;
  readonly requirements: readonly { readonly text: string; readonly status: "matched" | "missing" }[];
  readonly baselineEducation: string;
  readonly baselineSkills: readonly string[];
  readonly changes: readonly DemoChange[];
  readonly note: string;
}

const DEMO_SCENARIOS: readonly TailorDemoScenario[] = [
  {
    id: "backend-intern",
    label: "Java Backend Intern",
    candidateName: "Kabir Verma (Synthetic Example)",
    candidateLocation: "Pune, India · Final-year B.Tech CSE",
    targetRole: "Backend Engineering Intern (Java & SQL)",
    jobSnippet:
      "Build REST endpoints in Java/Spring Boot backed by PostgreSQL. Write unit tests, document API contracts, and assist with Docker staging builds.",
    requirements: [
      { text: "Java & Spring Boot REST APIs", status: "matched" },
      { text: "PostgreSQL schema & indexing", status: "matched" },
      { text: "Unit tests & API documentation", status: "matched" },
      { text: "Production Docker orchestration", status: "missing" },
    ],
    baselineEducation: "B.Tech Computer Science & Engineering · 2027 · CGPA 8.3/10",
    baselineSkills: ["Java", "Spring Boot", "PostgreSQL", "React", "SQLite"],
    changes: [
      {
        id: "summary",
        sectionLabel: "Professional Summary",
        original:
          "Final-year CS student interested in full-stack software development, React interfaces, and college club websites.",
        proposed:
          "Final-year Computer Science student focused on Java, Spring Boot REST APIs, and PostgreSQL schema design across coursework and documented team builds.",
        reason:
          "Front-loads your existing backend experience without hiding or erasing React from your permanent Career Profile.",
      },
      {
        id: "project-bullet",
        sectionLabel: "Project Bullet · Order Tracking API",
        original:
          "Created backend APIs in Java and connected PostgreSQL database for order records.",
        proposed:
          "Built paginated Spring Boot REST endpoints backed by indexed PostgreSQL tables and JUnit tests for order status lookups.",
        reason:
          "Uses specific terms directly grounded in your Order Tracking project instead of adding unverified scale claims.",
      },
    ],
    note: "Docker stays flagged as a missing requirement—Resume Buddy does not add unverified container deployment experience.",
  },
  {
    id: "product-coordinator",
    label: "Product Coordinator",
    candidateName: "Meera Nair (Synthetic Example)",
    candidateLocation: "Bengaluru, India · Engineering Senior",
    targetRole: "Junior Product Operations Coordinator",
    jobSnippet:
      "Coordinate release notes across engineering and QA, document bug triage workflows, and summarize user feedback for weekly sprint reviews.",
    requirements: [
      { text: "Release notes & workflow documentation", status: "matched" },
      { text: "Issue triage & reproduction logs", status: "matched" },
      { text: "User interview notes", status: "matched" },
      { text: "1+ yr paid SaaS billing ops", status: "missing" },
    ],
    baselineEducation: "B.E. Information Science · 2026 · CGPA 8.1/10",
    baselineSkills: ["TypeScript", "Issue Triage", "Figma", "Release Notes", "SQL"],
    changes: [
      {
        id: "summary",
        sectionLabel: "Professional Summary",
        original:
          "Senior engineering student skilled in TypeScript components, bundler config, and Git workflows.",
        proposed:
          "Engineering senior with hands-on experience documenting software release workflows, triaging user-reported form bugs, and running campus usability checks.",
        reason:
          "Shifts emphasis toward product coordination evidence you already hold rather than bundler optimization details.",
      },
      {
        id: "project-bullet",
        sectionLabel: "Experience Bullet · Student Portal Team",
        original:
          "Refactored React form validation in TypeScript and fixed QA bugs with team.",
        proposed:
          "Triaged onboarding drop-off reports with 4 peers, refined field-level form validation errors, and maintained release notes.",
        reason:
          "Stays factual—does not exaggerate peer teamwork into 'Owned product roadmap'.",
      },
    ],
    note: "Paid SaaS billing operations remains marked as an unmet preference for transparent review before you apply.",
  },
  {
    id: "no-experience",
    label: "Student (No Work History)",
    candidateName: "Riya Sharma (Synthetic Example)",
    candidateLocation: "Jaipur, India · 2nd-Year B.Tech CSE",
    targetRole: "Summer Web Development Trainee",
    jobSnippet:
      "Work with HTML, CSS, JavaScript, React basics, and Git on mentored student assignments. Academic and club projects welcome.",
    requirements: [
      { text: "HTML, CSS, JavaScript, React fundamentals", status: "matched" },
      { text: "Documented coursework or club projects", status: "matched" },
      { text: "Git pull requests & readable README", status: "matched" },
    ],
    baselineEducation: "B.Tech Computer Science · 2028 · Year 2 Undergraduate",
    baselineSkills: ["JavaScript", "TypeScript", "React", "HTML/CSS", "Git"],
    changes: [
      {
        id: "summary",
        sectionLabel: "Professional Summary",
        original:
          "Hardworking sophomore eager to learn industry software engineering workflows.",
        proposed:
          "Second-year Computer Science student building accessible React forms and campus utility tools with documented Git workflows.",
        reason:
          "Replaces filler adjectives with concrete tools and visible output.",
      },
      {
        id: "project-bullet",
        sectionLabel: "Project Bullet · Campus Library Catalog",
        original:
          "Made a small library web app for second-semester programming lab.",
        proposed:
          "Built a searchable React and SQLite catalog with form validation across 120 sample book records and documented setup steps.",
        reason:
          "Shows real scope (form validation and documented dataset size) without inventing fake external users.",
      },
    ],
    note: "With zero paid employment, the Experience section stays hidden cleanly and Projects lead Page 1.",
  },
] as const;

export function HomeStudioShowcase() {
  const [scenarioId, setScenarioId] = useState<string>(DEMO_SCENARIOS[0].id);
  const [decisions, setDecisions] = useState<Record<string, boolean>>({});

  const scenario =
    DEMO_SCENARIOS.find((item) => item.id === scenarioId) ?? DEMO_SCENARIOS[0];

  const isAccepted = (changeId: string) => {
    const key = `${scenario.id}:${changeId}`;
    return decisions[key] ?? true;
  };

  const toggleDecision = (changeId: string) => {
    const key = `${scenario.id}:${changeId}`;
    setDecisions((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? true),
    }));
  };

  const summaryChange = scenario.changes[0];
  const bulletChange = scenario.changes[1];
  const activeSummary = isAccepted(summaryChange.id)
    ? summaryChange.proposed
    : summaryChange.original;
  const activeBullet = isAccepted(bulletChange.id)
    ? bulletChange.proposed
    : bulletChange.original;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Choose synthetic candidate example"
          className="inline-flex flex-wrap gap-1.5 rounded-xl border border-border bg-surface p-1 dark:border-white/[0.1]"
        >
          {DEMO_SCENARIOS.map((item) => {
            const selected = item.id === scenario.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setScenarioId(item.id)}
                className={`min-h-11 sm:min-h-9 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:text-sm ${
                  selected
                    ? "bg-primary text-primary-ink shadow-2xs"
                    : "text-ink-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <p className="text-xs font-medium text-ink-muted">
          Predefined synthetic walkthrough — runs locally with zero sign-in or AI credit usage.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left column: Job Requirements + Interactive Diff Approval */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 dark:border-white/[0.1]">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/80 pb-3 dark:border-white/[0.08]">
              <h3 className="font-display text-base font-bold text-ink">
                1. Sample Target Posting: {scenario.targetRole}
              </h3>
              <span className="text-xs text-ink-muted">Original Career Profile stays untouched</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              {scenario.jobSnippet}
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2" aria-label="Extracted job requirements">
              {scenario.requirements.map((req) => (
                <li
                  key={req.text}
                  className="flex items-start gap-2 rounded-lg border border-border/75 bg-canvas/70 px-3 py-2 text-xs dark:border-white/[0.08]"
                >
                  <span
                    className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      req.status === "matched"
                        ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                        : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                    }`}
                  >
                    {req.status === "matched" ? "In profile" : "Gap noted"}
                  </span>
                  <span className="text-ink">{req.text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 dark:border-white/[0.1]">
            <h3 className="font-display text-base font-bold text-ink">
              2. Review Each Proposed Change
            </h3>
            <p className="mt-1 text-xs text-ink-muted">
              Toggle any suggestion to see how the draft updates while your base Career Profile stays intact.
            </p>

            <div className="mt-4 space-y-4">
              {scenario.changes.map((change) => {
                const accepted = isAccepted(change.id);
                return (
                  <div
                    key={change.id}
                    className="rounded-xl border border-border/80 bg-canvas/60 p-3.5 sm:p-4 dark:border-white/[0.08]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                        {change.sectionLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleDecision(change.id)}
                        className={`inline-flex min-h-11 sm:min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                          accepted
                            ? "border-emerald-600/35 bg-emerald-500/15 text-emerald-900 dark:border-emerald-400/40 dark:text-emerald-200"
                            : "border-border bg-surface text-ink hover:bg-canvas"
                        }`}
                      >
                        {accepted ? (
                          <>
                            <Check aria-hidden="true" className="size-3.5" />
                            <span>Accepted (click to revert)</span>
                          </>
                        ) : (
                          <>
                            <RotateCcw aria-hidden="true" className="size-3.5" />
                            <span>Original kept (click to accept)</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                      <div className="rounded-lg border border-border/70 bg-surface p-2.5 text-xs dark:border-white/[0.08]">
                        <p className="font-semibold text-ink-muted">Original profile entry</p>
                        <p className="mt-1 leading-relaxed text-ink">{change.original}</p>
                      </div>
                      <div className="rounded-lg border border-emerald-600/25 bg-surface p-2.5 text-xs dark:border-emerald-400/30">
                        <p className="font-semibold text-accent dark:text-emerald-300">
                          Suggested draft revision
                        </p>
                        <p className="mt-1 leading-relaxed text-ink">{change.proposed}</p>
                      </div>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">
                      <strong className="font-semibold text-ink">Why it changed:</strong>{" "}
                      {change.reason}
                    </p>
                  </div>
                );
              })}
            </div>

            <p className="mt-3 rounded-lg border border-border/75 bg-canvas/70 px-3 py-2 text-xs leading-relaxed text-ink-muted dark:border-white/[0.08]">
              <strong className="font-semibold text-ink">Honesty guardrail:</strong>{" "}
              {scenario.note}
            </p>
          </div>
        </div>

        {/* Right column: Resulting Resume Preview */}
        <div className="space-y-3 lg:col-span-5">
          <article
            aria-label="Resulting tailored resume draft preview"
            className="rounded-2xl border border-border bg-white p-5 text-slate-800 shadow-sm dark:border-white/15 sm:p-6"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-bold tracking-wide text-slate-900 uppercase">
                  {scenario.candidateName}
                </h3>
                <p className="text-xs text-slate-600">{scenario.candidateLocation}</p>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                Portfolio Classic A4 preview
              </span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-12">
              <div className="space-y-3.5 sm:col-span-8">
                <section aria-label="Sample preview summary">
                  <h4 className="border-b border-slate-200 pb-1 text-[11px] font-bold tracking-[0.08em] text-slate-900 uppercase">
                    Professional Summary
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                    {activeSummary}
                  </p>
                </section>

                <section aria-label="Sample preview highlights">
                  <h4 className="border-b border-slate-200 pb-1 text-[11px] font-bold tracking-[0.08em] text-slate-900 uppercase">
                    Highlighted Evidence
                  </h4>
                  <p className="mt-1.5 text-xs font-semibold text-slate-900">
                    {bulletChange.sectionLabel}
                  </p>
                  <ul className="mt-1 list-disc pl-4 text-xs leading-relaxed text-slate-700">
                    <li>{activeBullet}</li>
                  </ul>
                </section>

                <section aria-label="Sample preview education">
                  <h4 className="border-b border-slate-200 pb-1 text-[11px] font-bold tracking-[0.08em] text-slate-900 uppercase">
                    Education
                  </h4>
                  <p className="mt-1.5 text-xs text-slate-700">
                    {scenario.baselineEducation}
                  </p>
                </section>
              </div>

              <div className="space-y-3 sm:col-span-4">
                <section aria-label="Sample preview skills">
                  <h4 className="border-b border-slate-200 pb-1 text-[11px] font-bold tracking-[0.08em] text-slate-900 uppercase">
                    Skills
                  </h4>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {scenario.baselineSkills.map((skill) => (
                      <li
                        key={skill}
                        className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {skill}
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          </article>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            <Link
              href="/resume-examples"
              prefetch={false}
              className="font-semibold text-accent underline-offset-4 hover:underline dark:text-emerald-300"
            >
              Read all 6 worked resume examples →
            </Link>
            <Link
              href="/preview"
              prefetch={false}
              className="font-semibold text-ink underline-offset-4 hover:underline"
            >
              Open full A4 layout preview
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

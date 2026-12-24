"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Info,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import type {
  CompatibilityWarning,
  EligibilityAnalysis,
  EligibilityDimensionLabel,
  EvidenceMatchStatus,
  ExperienceCalculationReport,
  JobAnalysis,
  RequirementEvidenceMatch,
} from "@/features/tailoring/schemas";

interface JobEligibilityPanelProps {
  jobAnalysis: JobAnalysis;
  eligibility: EligibilityAnalysis;
  compatibilityWarning: CompatibilityWarning;
  experienceReport: ExperienceCalculationReport;
  evidenceMatches: RequirementEvidenceMatch[];
  onAddExperienceClick: () => void;
  onContinueTransferable: () => void;
  onCancel: () => void;
  hasFollowUps: boolean;
}

const MATCH_STATUS_META: Record<
  EvidenceMatchStatus,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  DIRECT_MATCH: {
    label: "Direct Match",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
    icon: CheckCircle2,
  },
  PARTIAL_MATCH: {
    label: "Partial Match",
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
    icon: Info,
  },
  TRANSFERABLE: {
    label: "Transferable",
    className:
      "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300",
    icon: Sparkles,
  },
  UNVERIFIED: {
    label: "Unverified",
    className:
      "border-amber-300 bg-amber-50/90 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200",
    icon: HelpCircle,
  },
  CONFIRMED_MISSING: {
    label: "Confirmed Missing",
    className:
      "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
    icon: XCircle,
  },
  CONFLICTING: {
    label: "Conflicting",
    className:
      "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
    icon: AlertTriangle,
  },
  NOT_APPLICABLE: {
    label: "Not Applicable",
    className:
      "border-border bg-canvas text-ink-muted dark:border-white/10",
    icon: Info,
  },
};

const LABEL_BADGE_STYLE: Record<EligibilityDimensionLabel, string> = {
  "Strong evidence":
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
  "Partial evidence":
    "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300",
  "Needs confirmation":
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
  "Mandatory requirement missing":
    "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
  "Insufficient information":
    "border-border bg-canvas text-ink-muted dark:border-white/10",
};

export function JobEligibilityPanel({
  jobAnalysis,
  eligibility,
  compatibilityWarning,
  experienceReport,
  evidenceMatches,
  onAddExperienceClick,
  onContinueTransferable,
  onCancel,
  hasFollowUps,
}: JobEligibilityPanelProps) {
  const [showAllRequirements, setShowAllRequirements] = useState(false);

  const visibleReqs = showAllRequirements
    ? evidenceMatches
    : evidenceMatches.slice(0, 8);

  const dimensions: Array<{
    title: string;
    label: EligibilityDimensionLabel;
    detail: string;
  }> = [
    {
      title: "Mandatory requirements",
      label: eligibility.mandatoryCoverage.label,
      detail: eligibility.mandatoryCoverage.detail,
    },
    {
      title: "Preferred qualifications",
      label: eligibility.preferredCoverage.label,
      detail: eligibility.preferredCoverage.detail,
    },
    {
      title: "Relevant experience",
      label: eligibility.relevantExperience.label,
      detail: eligibility.relevantExperience.detail,
    },
    {
      title: "Domain compatibility",
      label: eligibility.domainCompatibility.label,
      detail: eligibility.domainCompatibility.detail,
    },
    {
      title: "Evidence strength",
      label: eligibility.evidenceStrength.label,
      detail: eligibility.evidenceStrength.detail,
    },
    {
      title: "Keyword coverage",
      label: eligibility.keywordCoverage.label,
      detail: eligibility.keywordCoverage.detail,
    },
    {
      title: "Resume readability",
      label: eligibility.resumeReadability.label,
      detail: eligibility.resumeReadability.detail,
    },
    {
      title: "Document formatting",
      label: eligibility.documentFormatting.label,
      detail: eligibility.documentFormatting.detail,
    },
    {
      title: "Information completeness",
      label: eligibility.informationCompleteness.label,
      detail: eligibility.informationCompleteness.detail,
    },
  ];

  return (
    <div className="space-y-5">
      {/* 1. Prominent Domain / Eligibility Warning (when triggered) */}
      {compatibilityWarning.visible ? (
        <section
          role="alert"
          aria-labelledby="compatibility-warning-heading"
          className={`rounded-3xl border p-5 shadow-xs ${
            compatibilityWarning.severity === "critical"
              ? "border-rose-300 bg-rose-50/90 text-rose-950 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-100"
              : "border-amber-300 bg-amber-50/90 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-100"
          }`}
        >
          <div className="flex items-start gap-3">
            <ShieldAlert
              aria-hidden="true"
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                compatibilityWarning.severity === "critical"
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <h2
                  id="compatibility-warning-heading"
                  className="font-display text-base font-bold"
                >
                  {compatibilityWarning.title}
                </h2>
                <p className="mt-1 text-sm leading-relaxed">
                  {compatibilityWarning.message}
                </p>
              </div>

              {compatibilityWarning.missingMandatoryRequirements.length > 0 ? (
                <div className="space-y-1 text-xs">
                  <p className="font-semibold">Unverified or missing mandatory criteria:</p>
                  <ul className="list-disc space-y-0.5 pl-4">
                    {compatibilityWarning.missingMandatoryRequirements.map((req) => (
                      <li key={req}>{req}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {compatibilityWarning.transferableHighlights.length > 0 ? (
                <div className="space-y-1 text-xs">
                  <p className="font-semibold">Verified transferable strengths detected:</p>
                  <ul className="list-disc space-y-0.5 pl-4">
                    {compatibilityWarning.transferableHighlights.map((hl) => (
                      <li key={hl}>{hl}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2 pt-1.5">
                {hasFollowUps ? (
                  <button
                    type="button"
                    onClick={onAddExperienceClick}
                    className="inline-flex min-h-10 items-center justify-center rounded-xl bg-surface px-3.5 py-2 text-xs font-semibold text-ink shadow-2xs ring-1 ring-border transition hover:border-accent dark:bg-[#14141B] dark:text-white dark:ring-white/15"
                  >
                    Add relevant experience
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={onContinueTransferable}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#34D399] px-4 py-2 text-xs font-semibold text-[#052e16] shadow-xs transition hover:bg-[#10b981]"
                >
                  Continue with available experience
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  className={`inline-flex min-h-10 items-center justify-center rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    compatibilityWarning.severity === "critical"
                      ? "border-rose-300 bg-white/70 text-rose-900 hover:bg-rose-100 dark:border-rose-400/35 dark:bg-rose-950/40 dark:text-rose-100 dark:hover:bg-rose-900/50"
                      : "border-amber-300 bg-white/70 text-amber-950 hover:bg-amber-100 dark:border-amber-400/35 dark:bg-amber-950/40 dark:text-amber-100 dark:hover:bg-amber-900/50"
                  }`}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* 2. Parsed Role Overview + Contradictions / Ambiguities */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-2xs dark:border-white/[0.08] dark:bg-[#14141B]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Job Intelligence Extraction
            </p>
            <h2 className="font-display text-lg font-bold text-ink">
              {jobAnalysis.jobTitle || "Target Role"}
            </h2>
            <p className="text-xs text-ink-muted">
              {[
                jobAnalysis.industry,
                jobAnalysis.seniority,
                jobAnalysis.employmentType,
                jobAnalysis.workArrangement,
              ]
                .filter(Boolean)
                .join(" · ") || "General classification"}
            </p>
          </div>
          {jobAnalysis.extractedContactsRemoved > 0 ? (
            <span className="rounded-full border border-border bg-canvas px-3 py-1 text-[11px] font-medium text-ink-muted dark:border-white/10">
              {jobAnalysis.extractedContactsRemoved} recruiter contact artifact(s) excluded
            </span>
          ) : null}
        </div>

        {jobAnalysis.contradictions.length > 0 || jobAnalysis.ambiguities.length > 0 ? (
          <div className="mt-4 space-y-2 rounded-2xl border border-amber-200 bg-amber-50/75 p-3.5 text-xs text-amber-950 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>Listing contradictions or ambiguities detected</span>
            </p>
            <ul className="list-disc space-y-1 pl-5">
              {jobAnalysis.contradictions.map((c) => (
                <li key={c}>{c}</li>
              ))}
              {jobAnalysis.ambiguities.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Experience Deterministic Reality Check */}
        <div className="mt-4 grid gap-2.5 rounded-2xl border border-border/80 bg-canvas/55 p-3.5 text-xs sm:grid-cols-4 dark:border-white/[0.08] dark:bg-[#0B0B0F]/60">
          <div>
            <span className="block text-[11px] text-ink-muted">Full-time work</span>
            <strong className="text-sm tabular-nums text-ink">
              {Math.round((experienceReport.totalProfessionalMonths / 12) * 10) / 10} yrs
            </strong>
          </div>
          <div>
            <span className="block text-[11px] text-ink-muted">Domain match duration</span>
            <strong className="text-sm tabular-nums text-ink">
              {Math.round((experienceReport.domainSpecificMonths / 12) * 10) / 10} yrs
            </strong>
          </div>
          <div>
            <span className="block text-[11px] text-ink-muted">Internships / freelance</span>
            <strong className="text-sm tabular-nums text-ink">
              {experienceReport.internshipMonths + experienceReport.freelanceMonths > 0
                ? `${experienceReport.totalElapsedMonths} mo (non-overlapping)`
                : "0 mo"}
            </strong>
          </div>
          <div>
            <span className="block text-[11px] text-ink-muted">Academic projects</span>
            <strong className="text-sm tabular-nums text-ink">
              {experienceReport.academicProjectCount} (non-employment)
            </strong>
          </div>
        </div>
      </section>

      {/* 3. Multi-Dimension Eligibility Breakdown */}
      <section className="space-y-3 rounded-3xl border border-border bg-surface p-5 shadow-2xs dark:border-white/[0.08] dark:bg-[#14141B]">
        <div className="space-y-0.5">
          <h3 className="font-display text-base font-bold text-ink">
            Multi-dimensional eligibility &amp; readiness
          </h3>
          {eligibility.assessment && <p className="text-sm font-medium">
            Relevance · {eligibility.assessment.tailoringStrategy.replaceAll('_',' ')} · Eligibility · {eligibility.assessment.eligibilityStatus.replaceAll('_',' ')}
          </p>}
          <p className="text-xs text-ink-muted">{eligibility.advisoryDisclaimer}</p>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {dimensions.map((dim) => (
            <div
              key={dim.title}
              className="flex flex-col justify-between gap-1.5 rounded-2xl border border-border/80 bg-canvas/55 p-3 dark:border-white/[0.08] dark:bg-[#0B0B0F]/60"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs font-semibold text-ink">{dim.title}</span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${LABEL_BADGE_STYLE[dim.label]}`}
                >
                  {dim.label}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-ink-muted">{dim.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Requirement-by-Requirement Evidence Verification */}
      <section className="space-y-3 rounded-3xl border border-border bg-surface p-5 shadow-2xs dark:border-white/[0.08] dark:bg-[#14141B]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-ink">
              Requirement-to-evidence trace ({evidenceMatches.length})
            </h3>
            <p className="text-xs text-ink-muted">
              Every requirement is checked against your Career Profile and selected base resume.
            </p>
          </div>
          {evidenceMatches.length > 8 ? (
            <button
              type="button"
              onClick={() => setShowAllRequirements((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink dark:border-white/10"
            >
              <span>{showAllRequirements ? "Show fewer" : `Show all ${evidenceMatches.length}`}</span>
              <ChevronDown
                aria-hidden="true"
                className={`h-3.5 w-3.5 transition-transform ${
                  showAllRequirements ? "rotate-180" : ""
                }`}
              />
            </button>
          ) : null}
        </div>

        <div className="space-y-2">
          {visibleReqs.map((match) => {
            const meta = MATCH_STATUS_META[match.status];
            const Icon = meta.icon;
            return (
              <div
                key={match.requirementId}
                className="rounded-2xl border border-border/80 bg-canvas/50 p-3 dark:border-white/[0.08] dark:bg-[#0B0B0F]/55"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted ring-1 ring-border dark:bg-[#1A1A24] dark:ring-white/10">
                        {match.priority}
                      </span>
                      <span className="text-[11px] font-medium text-ink-muted">
                        {match.category.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-ink">{match.requirement}</p>
                    <p className="text-[11px] text-ink-muted">{match.explanation}</p>
                    {match.transferableBridge ? (
                      <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                        Bridge note: {match.transferableBridge}
                      </p>
                    ) : null}
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                  >
                    <Icon aria-hidden="true" className="h-3 w-3" />
                    <span>{meta.label}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

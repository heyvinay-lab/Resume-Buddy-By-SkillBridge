"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Eye,
  FileCheck2,
  FileUp,
  Info,
  Loader2,
  SearchCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { resolveResumeAnalysis } from "@/lib/resume/analysis-engine";
import { resolvePaperSize, type FitMetricsReport } from "@/lib/resume/auto-fit";
import type { PostExportValidationReport } from "@/lib/resume/pdf-validator";
import type {
  EligibilityStatusCode,
  TailoredResume,
} from "@/types/resume";
import { inputClass } from "./ResumeFields";

interface AtsScorePanelProps {
  resume: TailoredResume;
  fitMetrics?: FitMetricsReport | null;
  pdfReport?: PostExportValidationReport | null;
  onPdfReportChange?: (report: PostExportValidationReport | null) => void;
  onSwitchToEdit?: () => void;
  onSwitchToDesign?: () => void;
  onSwitchToPreview?: () => void;
  onApplyAutoFit?: () => void;
}

const ELIGIBILITY_STYLE: Record<
  EligibilityStatusCode,
  { badge: string; box: string }
> = {
  likely_eligible: {
    badge:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200",
    box: "border-emerald-200/80 bg-emerald-50/55 dark:border-emerald-500/20 dark:bg-emerald-500/10",
  },
  potentially_eligible: {
    badge:
      "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-200",
    box: "border-sky-200/80 bg-sky-50/55 dark:border-sky-500/20 dark:bg-sky-500/10",
  },
  needs_confirmation: {
    badge:
      "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200",
    box: "border-amber-200/80 bg-amber-50/55 dark:border-amber-500/20 dark:bg-amber-500/10",
  },
  low_fit: {
    badge:
      "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200",
    box: "border-rose-200/80 bg-rose-50/55 dark:border-rose-500/20 dark:bg-rose-500/10",
  },
  not_evaluated: {
    badge:
      "border-border bg-surface text-ink-muted dark:border-white/10 dark:bg-elevated",
    box: "border-border/80 bg-surface/65 dark:border-white/[0.08]",
  },
};

function scoreBadgeTone(score: number | null): string {
  if (score === null) {
    return "border-border bg-surface text-ink-muted dark:border-white/10";
  }
  if (score >= 80) {
    return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300";
  }
  if (score >= 55) {
    return "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300";
  }
  return "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300";
}

export function AtsScorePanel({
  resume,
  fitMetrics = null,
  pdfReport: controlledPdfReport,
  onPdfReportChange,
  onSwitchToEdit,
  onSwitchToDesign,
  onSwitchToPreview,
  onApplyAutoFit,
}: AtsScorePanelProps) {
  const [jobInput, setJobInput] = useState(resume.job_description ?? "");
  const [analyzedJob, setAnalyzedJob] = useState(resume.job_description ?? "");

  useEffect(() => {
    if (!jobInput.trim() || jobInput === analyzedJob) return;
    const timer = setTimeout(() => {
      setAnalyzedJob(jobInput);
    }, 500);
    return () => clearTimeout(timer);
  }, [jobInput, analyzedJob]);
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [showQualityBreakdown, setShowQualityBreakdown] = useState(false);
  const [internalPdfReport, setInternalPdfReport] =
    useState<PostExportValidationReport | null>(null);
  const [pdfChecking, setPdfChecking] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pdfReport =
    controlledPdfReport !== undefined ? controlledPdfReport : internalPdfReport;
  const setPdfReport = (next: PostExportValidationReport | null) => {
    if (controlledPdfReport === undefined) {
      setInternalPdfReport(next);
    }
    onPdfReportChange?.(next);
  };

  const analysis = useMemo(
    () =>
      resolveResumeAnalysis({
        resumeId: resume.id,
        resumeVersion: resume.revision,
        content: resume.tailored_content,
        templateId: resume.template_id,
        spacingMode: resume.spacing_mode,
        jobDescription: analyzedJob,
        baselineContent: resume.analysis_source,
        fitMetrics,
        pdfReport,
      }),
    [
      resume.id,
      resume.revision,
      resume.tailored_content,
      resume.template_id,
      resume.spacing_mode,
      resume.analysis_source,
      analyzedJob,
      fitMetrics,
      pdfReport,
    ]
  );

  const { atsCompatibility, resumeQuality, jobMatch, eligibility, documentHealth } =
    analysis;

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setPasteFeedback(
          "Clipboard is empty. Copy a job posting and paste it here."
        );
        return;
      }
      setJobInput(text);
      setAnalyzedJob(text);
      setPasteFeedback("Pasted and evaluated.");
    } catch {
      setPasteFeedback(
        "Clipboard access unavailable. Paste directly into the text box."
      );
    }
  };

  const handleInspectPdf = async (file: File) => {
    if (!file) return;
    setPdfChecking(true);
    setPdfError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("resume_content", JSON.stringify(resume.tailored_content));
      formData.append("template_id", resume.template_id);
      formData.append("paper_size", resolvePaperSize(resume.tailored_content.layout));
      const data = await apiFetch<{
        report: PostExportValidationReport;
      }>("/api/validate-pdf", {
        method: "POST",
        body: formData,
      });
      setPdfReport(data.report);
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? err.message
          : "Could not inspect this PDF file. Please upload a PDF exported from Save as PDF."
      );
    } finally {
      setPdfChecking(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const jumpForAction = (tab?: "edit" | "design" | "pdf") => {
    if (tab === "edit") onSwitchToEdit?.();
    else if (tab === "design") onSwitchToDesign?.();
    else if (tab === "pdf") fileInputRef.current?.click();
  };

  return (
    <div className="space-y-4">
      {/* 1. ATS Compatibility & Resume Quality */}
      <section
        aria-label="ATS Compatibility and Resume Quality"
        className="space-y-3 rounded-2xl border border-border bg-canvas/55 p-3.5 sm:p-4 dark:border-white/[0.08]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Document &amp; Structure Audit
            </p>
            <h2 className="font-display text-lg font-bold text-ink">
              ATS Compatibility
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 font-display text-lg font-bold tabular-nums ${scoreBadgeTone(
                atsCompatibility.score
              )}`}
            >
              {atsCompatibility.score !== null ? `${atsCompatibility.score}/100` : "—"}
            </span>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-ink-muted">
          {atsCompatibility.explanation}
        </p>

        {/* Secondary Student-Fair Resume Quality Bar */}
        <div className="rounded-xl border border-border/80 bg-surface px-3 py-2.5 dark:border-white/[0.08] dark:bg-elevated/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-ink">Resume Quality</span>
              <span className="ml-2 text-[11px] text-ink-muted">
                Clarity, structure &amp; project evidence
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums ${scoreBadgeTone(
                  resumeQuality.score
                )}`}
              >
                {resumeQuality.score !== null ? `${resumeQuality.score}/100` : "—"}
              </span>
              {resumeQuality.criteria.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowQualityBreakdown((prev) => !prev)}
                  aria-expanded={showQualityBreakdown}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-ink-muted hover:bg-canvas hover:text-ink dark:hover:bg-white/[0.06]"
                >
                  <span>{showQualityBreakdown ? "Hide" : "Details"}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 transition-transform ${
                      showQualityBreakdown ? "rotate-180" : ""
                    }`}
                  />
                </button>
              ) : null}
            </div>
          </div>

          {showQualityBreakdown ? (
            <div className="mt-2.5 space-y-2 border-t border-border/70 pt-2.5 dark:border-white/[0.08]">
              {resumeQuality.criteria.map((item) => {
                const pct = item.max > 0 ? Math.round((item.score / item.max) * 100) : 0;
                return (
                  <div key={item.key} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink">{item.label}</span>
                      <span className="tabular-nums font-semibold text-ink-muted">
                        {item.score}/{item.max}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/80 dark:bg-white/[0.09]">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 80
                            ? "bg-emerald-500"
                            : pct >= 50
                              ? "bg-amber-500"
                              : "bg-rose-500"
                        }`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                    {item.hints[0] ? (
                      <p className="text-[11px] text-ink-muted">{item.hints[0]}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* 7-Factor Expandable ATS Breakdown */}
        {atsCompatibility.criteria.length > 0 ? (
          <div className="space-y-2 pt-0.5">
            {atsCompatibility.criteria.map((metric) => {
              const pct =
                metric.max > 0 ? Math.round((metric.score / metric.max) * 100) : 100;
              const isExpanded = expandedKey === metric.key;
              const hasDetails = metric.hints.length > 0 || pct < 100;

              return (
                <div
                  key={metric.key}
                  className="rounded-xl border border-border/80 bg-surface/90 px-3 py-2 dark:border-white/[0.08] dark:bg-elevated/60"
                >
                  <button
                    type="button"
                    aria-expanded={hasDetails ? isExpanded : undefined}
                    onClick={() =>
                      setExpandedKey(isExpanded ? null : metric.key)
                    }
                    className="flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 text-left text-xs"
                  >
                    <span className="font-semibold text-ink">{metric.label}</span>
                    <span className="flex shrink-0 items-center gap-1.5 tabular-nums font-semibold text-ink-muted">
                      <span>
                        {metric.score}/{metric.max}
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-3.5 w-3.5 transition-transform ${
                          isExpanded ? "rotate-180 text-accent" : ""
                        }`}
                      />
                    </span>
                  </button>

                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-border/80 dark:bg-white/[0.09]">
                    <div
                      className={`h-full rounded-full transition-[width,background-color] duration-200 ease-[var(--ease-out)] ${
                        pct >= 80
                          ? "bg-emerald-500"
                          : pct >= 55
                            ? "bg-amber-500"
                            : "bg-rose-500"
                      }`}
                      style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
                    />
                  </div>

                  {isExpanded ? (
                    <div className="mt-2 space-y-2 border-t border-border/70 pt-2 text-[11px] text-ink-muted dark:border-white/[0.08]">
                      <p className="font-medium text-ink">{metric.summary}</p>
                      {metric.hints.length > 0 ? (
                        <ul className="list-disc space-y-1 pl-4">
                          {metric.hints.map((hint) => (
                            <li key={hint}>{hint}</li>
                          ))}
                        </ul>
                      ) : null}
                      {metric.actionTab ? (
                        <button
                          type="button"
                          onClick={() => jumpForAction(metric.actionTab)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-accent transition hover:border-accent/50 dark:border-white/[0.1] dark:text-emerald-300"
                        >
                          <Wrench aria-hidden="true" className="h-3 w-3" />
                          <span>
                            {metric.actionTab === "design"
                              ? "Adjust formatting in Design tab"
                              : "Update in Edit tab"}
                          </span>
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border p-3 text-xs text-ink-muted">
            {atsCompatibility.suggestions[0]}
          </div>
        )}

        {onSwitchToDesign ? (
          <div className="flex flex-wrap justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={onSwitchToDesign}
              className="inline-flex min-h-10 sm:min-h-8 items-center rounded-lg border border-border bg-surface px-3 py-1.5 text-xs sm:text-[11px] font-semibold text-ink-muted transition hover:border-accent/45 hover:text-accent dark:border-white/[0.1] dark:hover:text-emerald-300"
            >
              Adjust formatting in Design tab
            </button>
          </div>
        ) : null}
      </section>

      {/* 2. Job Match & Candidate Eligibility */}
      <section
        aria-label="Job Match and Candidate Eligibility"
        className="space-y-3 rounded-2xl border border-border bg-canvas/55 p-3.5 sm:p-4 dark:border-white/[0.08]"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Target Role Fit &amp; Eligibility
            </p>
            <h3 className="font-display text-base font-bold text-ink">
              Job Match
            </h3>
          </div>

          {jobMatch !== null ? (
            <div className="flex items-baseline gap-2">
              <span
                className={`rounded-full border px-3 py-0.5 font-display text-xl font-bold tabular-nums ${scoreBadgeTone(
                  jobMatch.score
                )}`}
              >
                {jobMatch.score}/100
              </span>
              {jobMatch.baselineScore !== null ? (
                <span className="text-xs text-ink-muted tabular-nums">
                  Original: {jobMatch.baselineScore}/100
                </span>
              ) : null}
            </div>
          ) : (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ELIGIBILITY_STYLE.not_evaluated.badge}`}
            >
              Not evaluated
            </span>
          )}
        </div>

        {/* Explicit Eligibility Banner */}
        <div
          className={`space-y-1.5 rounded-xl border p-3 text-xs ${
            ELIGIBILITY_STYLE[eligibility.status].box
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-ink">Eligibility</span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                ELIGIBILITY_STYLE[eligibility.status].badge
              }`}
            >
              {eligibility.label}
            </span>
          </div>
          <p className="leading-relaxed text-ink-muted">{eligibility.summary}</p>
        </div>

        {/* Missing Mandatory Requirements Warning (honest & unmasked) */}
        {jobMatch && jobMatch.mandatoryGaps.length > 0 ? (
          <div className="space-y-1.5 rounded-xl border border-rose-200 bg-rose-50/75 p-3 text-xs text-rose-950 dark:border-rose-500/25 dark:bg-rose-500/12 dark:text-rose-200">
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span>
                {jobMatch.mandatoryMissing} missing mandatory requirement(s)
              </span>
            </div>
            <ul className="list-disc space-y-1 pl-4 text-[11px] leading-relaxed">
              {jobMatch.mandatoryGaps.slice(0, 4).map((gap) => (
                <li key={gap.requirement}>{gap.requirement}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="ats-job-description"
              className="text-xs font-semibold text-ink-muted"
            >
              Job description (optional)
            </label>
            <button
              type="button"
              onClick={() => void handlePasteClipboard()}
              className="inline-flex min-h-9 sm:min-h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs sm:text-[11px] font-semibold text-ink-muted transition hover:border-accent/40 hover:text-ink dark:border-white/[0.1]"
            >
              <ClipboardPaste aria-hidden="true" className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
              <span>Paste</span>
            </button>
          </div>
          <textarea
            id="ats-job-description"
            className={inputClass}
            rows={4}
            value={jobInput}
            maxLength={20000}
            placeholder="Paste a target job description to check job match, mandatory qualifications, and keyword coverage..."
            onChange={(event) => {
              const next = event.target.value;
              setJobInput(next);
              if (!next.trim()) setAnalyzedJob("");
            }}
          />
          {pasteFeedback ? (
            <p className="text-[11px] text-ink-muted">{pasteFeedback}</p>
          ) : null}
          <button
            type="button"
            disabled={!jobInput.trim()}
            onClick={() => setAnalyzedJob(jobInput)}
            className="inline-flex min-h-11 sm:min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-ink shadow-xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
          >
            <SearchCheck aria-hidden="true" className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span>Analyze match</span>
          </button>
        </div>

        {jobMatch ? (
          <>
            <p className="text-[11px] leading-relaxed text-ink-muted">
              {jobMatch.explanation}
            </p>
            <dl className="divide-y divide-border/80 text-xs dark:divide-white/[0.08]">
              {jobMatch.criteria.map((row) => (
                <div key={row.key} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <dt className="font-medium text-ink">{row.label}</dt>
                    <p className="text-[11px] text-ink-muted">{row.detail}</p>
                  </div>
                  <dd className="shrink-0 tabular-nums font-semibold text-ink">
                    {row.score} / {row.max}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="space-y-2 text-xs leading-5">
              <p>
                <strong>Matched keywords:</strong>{" "}
                {jobMatch.matchedKeywords.join(", ") || "None found"}
              </p>
              <p>
                <strong>Missing terms:</strong>{" "}
                {jobMatch.missingKeywords.join(", ") || "None missing"}
              </p>
            </div>
          </>
        ) : (
          <p className="rounded-xl border border-dashed border-border/80 p-3 text-xs text-ink-muted">
            Add a job description to check job match.
          </p>
        )}
      </section>

      {/* 3. Live Document Health & Export Readiness */}
      <section
        aria-label="Document health and page layout"
        className="space-y-3 rounded-2xl border border-border bg-canvas/55 p-3.5 sm:p-4 dark:border-white/[0.08]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Pagination &amp; Formatting Integrity
            </p>
            <h3 className="font-display text-base font-bold text-ink">
              Document Health
            </h3>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              documentHealth.status === "healthy"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300"
                : documentHealth.status === "unknown"
                  ? "border-border bg-surface text-ink-muted dark:border-white/10"
                  : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300"
            }`}
          >
            {documentHealth.paperSize.toUpperCase()}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-ink-muted">
          {documentHealth.summary}
        </p>

        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
          <div className="rounded-xl border border-border/80 bg-surface p-2.5 dark:border-white/[0.08]">
            <span className="block text-[10px] text-ink-muted">Typography</span>
            <span className="font-semibold tabular-nums">
              {documentHealth.bodyFontPt}pt · {documentHealth.marginMm}mm
            </span>
          </div>
          <div className="rounded-xl border border-border/80 bg-surface p-2.5 dark:border-white/[0.08]">
            <span className="block text-[10px] text-ink-muted">Links &amp; QR</span>
            <span className="font-semibold tabular-nums">
              {documentHealth.linkCount} valid · {documentHealth.qrValid ? "QR OK" : "Check QR"}
            </span>
          </div>
          <div className="col-span-2 rounded-xl border border-border/80 bg-surface p-2.5 sm:col-span-1 dark:border-white/[0.08]">
            <span className="block text-[10px] text-ink-muted">PDF Status</span>
            <span className="font-semibold">
              {documentHealth.pdfVerified
                ? `Verified (${documentHealth.pdfScore ?? 100}/100)`
                : "Not checked yet"}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {documentHealth.overflowLines > 0 && onApplyAutoFit ? (
            <button
              type="button"
              onClick={onApplyAutoFit}
              className="inline-flex min-h-10 sm:min-h-8 items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs sm:text-[11px] font-semibold text-primary-ink hover:bg-primary-hover"
            >
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Auto-fit to 1 page</span>
            </button>
          ) : null}
          {onSwitchToPreview ? (
            <button
              type="button"
              onClick={onSwitchToPreview}
              className="inline-flex min-h-10 sm:min-h-8 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs sm:text-[11px] font-semibold text-ink hover:border-accent/40 hover:text-accent lg:hidden dark:border-white/[0.1]"
            >
              <Eye aria-hidden="true" className="h-3.5 w-3.5" />
              <span>View Preview</span>
            </button>
          ) : null}
        </div>
      </section>

      {/* 4. Independent Post-Export PDF Extraction & Reading-Order Validator */}
      <section
        aria-label="Post-export PDF validation"
        className="space-y-3 rounded-2xl border border-border bg-canvas/55 p-3.5 sm:p-4 dark:border-white/[0.08]"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Independent PDF Verification
            </p>
            <h3 className="font-display text-base font-bold text-ink">
              Inspect exported PDF
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              Upload your exported PDF to confirm selectable text, embedded links,
              and section reading order.
            </p>
          </div>
          <label className="inline-flex min-h-10 sm:min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent/40 hover:text-accent dark:border-white/[0.1]">
            {pdfChecking ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileUp aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            <span>{pdfChecking ? "Inspecting..." : "Check exported PDF"}</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              disabled={pdfChecking}
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  void handleInspectPdf(file);
                }
              }}
            />
          </label>
        </div>

        {pdfError ? (
          <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
            {pdfError}
          </p>
        ) : null}

        {pdfReport ? (
          <div className="space-y-3 border-t border-border/80 pt-3 dark:border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                <FileCheck2 aria-hidden="true" className="h-4 w-4 text-accent" />
                <span>
                  {pdfReport.label}:{" "}
                  <strong className="tabular-nums">
                    {pdfReport.estimatedParsingCompatibility}/100
                  </strong>
                </span>
              </div>
              <span className="text-[11px] tabular-nums text-ink-muted">
                {pdfReport.paperDetected.totalPages} page(s) ·{" "}
                {pdfReport.paperDetected.widthMm} ×{" "}
                {pdfReport.paperDetected.heightMm} mm (
                {pdfReport.paperDetected.matchedPaper.toUpperCase()})
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div className="rounded-xl border border-border/80 bg-surface p-2 dark:border-white/[0.08]">
                <span className="block text-[10px] text-ink-muted">
                  Field recovery
                </span>
                <span className="font-semibold tabular-nums">
                  {pdfReport.breakdown.fieldRecovery} / 50
                </span>
              </div>
              <div className="rounded-xl border border-border/80 bg-surface p-2 dark:border-white/[0.08]">
                <span className="block text-[10px] text-ink-muted">
                  Reading order
                </span>
                <span className="font-semibold tabular-nums">
                  {pdfReport.breakdown.readingOrder} / 20
                </span>
              </div>
              <div className="rounded-xl border border-border/80 bg-surface p-2 dark:border-white/[0.08]">
                <span className="block text-[10px] text-ink-muted">
                  Hyperlinks
                </span>
                <span className="font-semibold tabular-nums">
                  {pdfReport.breakdown.hyperlinkIntegrity} / 15
                </span>
              </div>
              <div className="rounded-xl border border-border/80 bg-surface p-2 dark:border-white/[0.08]">
                <span className="block text-[10px] text-ink-muted">
                  Text integrity
                </span>
                <span className="font-semibold tabular-nums">
                  {pdfReport.breakdown.formattingIntegrity} / 15
                </span>
              </div>
            </div>

            {pdfReport.readingOrder.extractedOrder.length > 0 ? (
              <p className="text-[11px] text-ink-muted">
                <strong>Extracted section order:</strong>{" "}
                {pdfReport.readingOrder.extractedOrder.join(" -> ")}
              </p>
            ) : null}

            {pdfReport.issues.length > 0 ? (
              <ul className="space-y-2">
                {pdfReport.issues.map((issue, idx) => (
                  <li
                    key={`${issue.section}-${idx}`}
                    className="rounded-xl border border-border bg-surface p-2.5 text-xs dark:border-white/[0.08]"
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-ink">
                      {issue.severity === "info" ? (
                        <Info aria-hidden="true" className="h-3.5 w-3.5 text-sky-600" />
                      ) : (
                        <AlertTriangle
                          aria-hidden="true"
                          className="h-3.5 w-3.5 text-amber-600"
                        />
                      )}
                      <span>
                        [{issue.severity.toUpperCase()}] {issue.section}
                      </span>
                    </div>
                    <p className="mt-1 text-ink-muted">{issue.explanation}</p>
                    <p className="mt-1 text-[11px] text-ink-muted">
                      <strong>Expected:</strong> {issue.expected} ·{" "}
                      <strong>Extracted:</strong> {issue.extracted}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-ink">
                      Fix: {issue.recommendedFix}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                <span>
                  All tested fields, hyperlinks, and section sequences extracted cleanly.
                </span>
              </div>
            )}

            <p className="text-[11px] leading-4 text-ink-muted/85">
              {pdfReport.limitations.join(" ")}
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}

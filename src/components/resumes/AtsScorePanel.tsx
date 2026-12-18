"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  FileCheck2,
  FileUp,
  Info,
  Loader2,
  SearchCheck,
} from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { analyzeResume } from "@/lib/resume/analysis";
import { resolvePaperSize } from "@/lib/resume/auto-fit";
import type { PostExportValidationReport } from "@/lib/resume/pdf-validator";
import type { TailoredResume } from "@/types/resume";
import { inputClass } from "./ResumeFields";

interface AtsScorePanelProps {
  resume: TailoredResume;
  onSwitchToDesign?: () => void;
}

type MetricKey = "completeness" | "format" | "quality";

export function AtsScorePanel({
  resume,
  onSwitchToDesign,
}: AtsScorePanelProps) {
  const [jobInput, setJobInput] = useState(resume.job_description ?? "");
  const [analyzedJob, setAnalyzedJob] = useState(resume.job_description ?? "");
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);
  const [expandedMetric, setExpandedMetric] = useState<MetricKey | null>(null);
  const [pdfReport, setPdfReport] = useState<PostExportValidationReport | null>(
    null
  );
  const [pdfChecking, setPdfChecking] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const analysis = analyzeResume(
    resume.tailored_content,
    resume.template_id,
    analyzedJob
  );
  const previous = resume.analysis_source
    ? analyzeResume(resume.analysis_source, resume.template_id, analyzedJob)
    : null;

  const { documentCompatibility, jobRelevance } = analysis;

  const metricRows: Array<{
    key: MetricKey;
    label: string;
    score: number;
    max: number;
    hints: string[];
    showDesignShortcut?: boolean;
  }> = [
    {
      key: "completeness",
      label: "Section completeness",
      score: documentCompatibility.completenessScore,
      max: documentCompatibility.completenessMax,
      hints: analysis.suggestions.filter(
        (s) =>
          s.includes("name") ||
          s.includes("contact") ||
          s.includes("summary") ||
          s.includes("experience") ||
          s.includes("education") ||
          s.includes("skills")
      ),
    },
    {
      key: "format",
      label: "Formatting & typography",
      score: documentCompatibility.formatScore,
      max: documentCompatibility.formatMax,
      hints: analysis.suggestions.filter(
        (s) =>
          s.includes("single-column") ||
          s.includes("10 pt") ||
          s.includes("selectable resume")
      ),
      showDesignShortcut: documentCompatibility.templateTier === "two-column",
    },
    {
      key: "quality",
      label: "Concise bullet quality",
      score: documentCompatibility.contentQualityScore,
      max: documentCompatibility.contentQualityMax,
      hints: analysis.suggestions.filter((s) => s.includes("shorter")),
    },
  ];

  const handlePasteClipboard = async () => {
    setPasteFeedback(null);
    try {
      const text = await navigator.clipboard?.readText();
      if (text?.trim()) {
        setJobInput(text);
        setAnalyzedJob(text);
      } else {
        setPasteFeedback("Clipboard is empty. Paste directly into the box below.");
      }
    } catch {
      setPasteFeedback("Clipboard access blocked—paste directly with Ctrl+V / Cmd+V.");
    }
  };

  const handleInspectPdf = async (file: File) => {
    setPdfError(null);
    setPdfChecking(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("resume_content", JSON.stringify(resume.tailored_content));
      formData.append("template_id", resume.template_id);
      formData.append(
        "paper_size",
        resolvePaperSize(resume.tailored_content.layout)
      );

      const response = await apiFetch<{ report: PostExportValidationReport }>(
        "/api/validate-pdf",
        {
          method: "POST",
          body: formData,
        }
      );
      setPdfReport(response.report);
    } catch (err) {
      setPdfReport(null);
      setPdfError(
        err instanceof Error
          ? err.message
          : "Could not inspect the uploaded PDF."
      );
    } finally {
      setPdfChecking(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Compact Document Compatibility Banner + Progress Bars */}
      <section
        aria-label="Document parsing compatibility"
        className="space-y-3 rounded-2xl border border-border bg-canvas/55 p-3.5 dark:border-white/[0.08]"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              {documentCompatibility.badgeLabel}
            </p>
            <h2 className="font-display text-lg font-bold text-ink">
              {analysis.hasJob ? "Estimated job match" : "Resume quality"}
            </h2>
          </div>
          <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-display text-lg font-bold text-emerald-800 tabular-nums dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
            {documentCompatibility.estimatedCompatibility}/100
          </span>
        </div>

        <p className="text-[11px] leading-relaxed text-ink-muted">
          {documentCompatibility.readingOrderLabel} · Missing job keywords never
          penalize layout compatibility.
        </p>

        <div className="space-y-2 pt-1">
          {metricRows.map((metric) => {
            const pct = metric.max > 0 ? Math.round((metric.score / metric.max) * 100) : 100;
            const imperfect = pct < 100;
            const isExpanded = expandedMetric === metric.key;

            return (
              <div
                key={metric.key}
                className="rounded-xl border border-border/80 bg-surface/85 px-3 py-2 dark:border-white/[0.08] dark:bg-elevated/60"
              >
                <button
                  type="button"
                  disabled={!imperfect}
                  aria-expanded={imperfect ? isExpanded : undefined}
                  onClick={() =>
                    imperfect &&
                    setExpandedMetric(isExpanded ? null : metric.key)
                  }
                  className={`flex w-full items-center justify-between gap-2 text-left text-xs ${
                    imperfect ? "cursor-pointer" : "cursor-default"
                  }`}
                >
                  <span className="font-semibold text-ink">{metric.label}</span>
                  <span className="flex items-center gap-1.5 tabular-nums font-semibold text-ink-muted">
                    <span>
                      {metric.score}/{metric.max}
                    </span>
                    {imperfect ? (
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-3.5 w-3.5 transition-transform ${
                          isExpanded ? "rotate-180 text-accent" : ""
                        }`}
                      />
                    ) : null}
                  </span>
                </button>

                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border/80 dark:bg-white/[0.09]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      pct >= 100 ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                    style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
                  />
                </div>

                {imperfect && isExpanded ? (
                  <div className="mt-2 space-y-2 border-t border-border/70 pt-2 text-[11px] text-ink-muted dark:border-white/[0.08]">
                    {metric.hints.length > 0 ? (
                      <ul className="list-disc space-y-1 pl-4">
                        {metric.hints.map((hint) => (
                          <li key={hint}>{hint}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>{documentCompatibility.explanation}</p>
                    )}

                    {metric.showDesignShortcut && onSwitchToDesign ? (
                      <button
                        type="button"
                        onClick={onSwitchToDesign}
                        className="inline-flex items-center gap-1 font-semibold text-accent hover:underline dark:text-emerald-300"
                      >
                        <span>Switch to a single-column template in Design</span>
                        <ArrowRight aria-hidden="true" className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Job Description Match */}
      <section
        aria-label="Job description relevance"
        className="space-y-3 rounded-2xl border border-border bg-canvas/55 p-3.5 dark:border-white/[0.08]"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Candidate Suitability (Truthful Evidence)
            </p>
            <h3 className="font-display text-base font-bold text-ink">
              Job description relevance
            </h3>
          </div>
          {jobRelevance.hasJob ? (
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold text-accent tabular-nums dark:text-emerald-300">
                {jobRelevance.estimatedRelevance}/100
              </span>
              {previous?.jobRelevance.estimatedRelevance != null ? (
                <span className="text-xs text-ink-muted">
                  Original: {previous.jobRelevance.estimatedRelevance}/100
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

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
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-muted transition hover:border-accent/40 hover:text-ink dark:border-white/[0.1]"
            >
              <ClipboardPaste aria-hidden="true" className="h-3 w-3" />
              <span>Paste</span>
            </button>
          </div>
          <textarea
            id="ats-job-description"
            className={inputClass}
            rows={4}
            value={jobInput}
            maxLength={20000}
            placeholder="Paste the target job posting to inspect keyword coverage and evidence match..."
            onChange={(event) => {
              const next = event.target.value;
              setJobInput(next);
              setAnalyzedJob(next);
            }}
          />
          {pasteFeedback ? (
            <p className="text-[11px] text-ink-muted">{pasteFeedback}</p>
          ) : null}
          <button
            type="button"
            disabled={!jobInput.trim()}
            onClick={() => setAnalyzedJob(jobInput)}
            className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-ink shadow-xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
          >
            <SearchCheck aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Analyze match</span>
          </button>
        </div>

        {jobRelevance.hasJob ? (
          <>
            <dl className="divide-y divide-border/80 text-xs dark:divide-white/[0.08]">
              <div className="flex justify-between gap-2 py-2">
                <dt className="text-ink-muted">Keyword coverage</dt>
                <dd className="tabular-nums font-semibold">
                  {jobRelevance.keywordsScore} / {jobRelevance.keywordsMax}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-2">
                <dt className="text-ink-muted">Requirement match</dt>
                <dd className="tabular-nums font-semibold">
                  {jobRelevance.relevanceScore} / {jobRelevance.relevanceMax}
                </dd>
              </div>
            </dl>
            <div className="space-y-2 text-xs leading-5">
              <p>
                <strong>Requirements with visible evidence:</strong>{" "}
                {jobRelevance.relevant} of {jobRelevance.requirements}
              </p>
              <p>
                <strong>Matched terms:</strong>{" "}
                {jobRelevance.matched.join(", ") || "None found"}
              </p>
              <p>
                <strong>Missing terms:</strong>{" "}
                {jobRelevance.missing.join(", ") || "None found"}
              </p>
            </div>
          </>
        ) : (
          <p className="text-xs text-ink-muted">{jobRelevance.explanation}</p>
        )}
      </section>

      {/* 3. Post-Export PDF Extraction & Reading-Order Validator */}
      <section
        aria-label="Post-export PDF validation"
        className="space-y-3 rounded-2xl border border-border bg-canvas/55 p-3.5 dark:border-white/[0.08]"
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
              Upload the PDF saved via Save as PDF to verify selectable text,
              links, and reading order inside your Resume Buddy session.
            </p>
          </div>
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent/40 hover:text-accent dark:border-white/[0.1]">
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

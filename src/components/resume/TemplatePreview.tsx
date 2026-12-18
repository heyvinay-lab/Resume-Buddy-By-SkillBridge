"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { Plus, Printer, RotateCcw } from "lucide-react";
import { ContextualPageHeader } from "@/components/navigation/ContextualPageHeader";
import { MarketingHeader } from "@/components/navigation/MarketingHeader";
import { FitStatusBadge } from "@/components/templates/FitStatusBadge";
import {
  ResumeRenderer,
  type OverflowReport,
} from "@/components/templates/ResumeRenderer";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { buildSignInHref } from "@/lib/auth/return-path";
import { readAuthHint, subscribeAuthHint } from "@/lib/auth/session-hint";
import { SNAPPY_SPRING } from "@/lib/motion";
import {
  DEFAULT_RESUME_LAYOUT,
  resetFormattingLayout,
} from "@/lib/resume/document";
import { SAMPLE_PORTFOLIO_RESUME } from "@/lib/sample-resume";
import type { ResumeLayout, ResumeTemplateId, SpacingMode } from "@/types/resume";

const LazyWorkspacePreviewHeader = dynamic(
  () =>
    import("@/components/navigation/WorkspacePreviewHeader").then(
      (mod) => mod.WorkspacePreviewHeader
    ),
  {
    ssr: false,
    loading: () => <MarketingHeader />,
  }
);

const PREVIEW_FIT_MODES: ReadonlyArray<{
  value: SpacingMode;
  label: string;
}> = [
  { value: "auto", label: "Smart Auto Fit" },
  { value: "compact", label: "Compact Fit" },
  { value: "standard", label: "Manual" },
];

export function TemplatePreview({ initialTemplate }: { initialTemplate: ResumeTemplateId }) {
  const hasSessionHint = useSyncExternalStore(
    subscribeAuthHint,
    readAuthHint,
    () => false
  );
  const [templateId, setTemplateId] = useState<ResumeTemplateId>(initialTemplate);
  const [spacingMode, setSpacingMode] = useState<SpacingMode>("auto");
  const [customLayout, setCustomLayout] = useState<ResumeLayout | null>(null);
  const [overflow, setOverflow] = useState<OverflowReport>({
    overflows: false,
    heightMm: 297,
    isA4Width: true,
  });
  const [optimizing, setOptimizing] = useState(false);

  const handleOverflow = useCallback((report: OverflowReport) => {
    setOverflow(report);
  }, []);

  const handleOptimizing = useCallback((busy: boolean) => {
    setOptimizing(busy);
  }, []);

  const previewContent = useMemo(
    () =>
      customLayout
        ? { ...SAMPLE_PORTFOLIO_RESUME, layout: customLayout }
        : SAMPLE_PORTFOLIO_RESUME,
    [customLayout]
  );

  const activeLayout = customLayout ?? DEFAULT_RESUME_LAYOUT;
  const updateManualLayout = (patch: Partial<ResumeLayout>) => {
    setSpacingMode("standard");
    setCustomLayout({ ...activeLayout, ...patch });
  };

  const handleReset = () => {
    setSpacingMode("auto");
    setCustomLayout(
      customLayout ? resetFormattingLayout(customLayout) : null
    );
  };

  const topHeader = hasSessionHint ? (
    <LazyWorkspacePreviewHeader fallback={<MarketingHeader />} />
  ) : (
    <MarketingHeader />
  );

  return (
    <div className="min-h-screen bg-canvas pb-14 text-ink print:min-h-0 print:bg-white print:pb-0">
      {topHeader}

      <main
        id="main-content"
        className="mx-auto max-w-6xl px-3 py-6 sm:px-6 sm:py-8 lg:px-8 print:mt-0 print:max-w-[210mm] print:p-0"
      >
        <ContextualPageHeader
          title="Resume Templates"
          subtitle="Compare all eight A4 layouts, adjust fitting modes, and verify page utilization before starting."
          breadcrumbs={[
            hasSessionHint
              ? { label: "My Resumes", href: "/dashboard" }
              : { label: "Home", href: "/" },
            { label: "Templates" },
          ]}
          actions={
            <>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:border-accent/40 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/[0.1]"
              >
                <Printer aria-hidden="true" className="h-3.5 w-3.5" />
                Save sample PDF
              </button>
              <Link
                href={
                  hasSessionHint
                    ? `/create?mode=blank&template=${templateId}`
                    : buildSignInHref(`/create?template=${templateId}`)
                }
                prefetch={false}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-ink shadow-xs transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                Use Template
              </Link>
            </>
          }
        />

        {/* Compact Template Controls Strip */}
        <div className="mb-5 space-y-3 rounded-2xl border border-border bg-surface p-3 shadow-2xs dark:border-white/[0.08] print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <label className="sr-only" htmlFor="preview-template-select">
                Select template
              </label>
              <select
                id="preview-template-select"
                aria-label="Select template"
                value={templateId}
                onChange={(e) =>
                  setTemplateId(e.target.value as ResumeTemplateId)
                }
                className="min-h-10 rounded-xl border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none dark:border-white/[0.1] dark:bg-[#0B0B0F]"
              >
                {TEMPLATE_REGISTRY.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </option>
                ))}
              </select>

              <div
                role="group"
                aria-label="Spacing density"
                className="relative flex flex-wrap items-center gap-0.5 rounded-xl border border-border bg-canvas p-0.5 dark:border-white/[0.08] dark:bg-[#0B0B0F]"
              >
                {PREVIEW_FIT_MODES.map((modeOption) => {
                  const active =
                    spacingMode === modeOption.value ||
                    (modeOption.value === "standard" && spacingMode === "relaxed");
                  return (
                    <button
                      key={modeOption.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSpacingMode(modeOption.value)}
                      className={`relative z-10 min-h-8 rounded-lg px-2.5 py-1 text-xs transition-colors ${
                        active
                          ? "font-semibold text-accent dark:text-emerald-300"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="preview-spacing-pill"
                          transition={SNAPPY_SPRING}
                          className="absolute inset-0 -z-10 rounded-lg bg-surface shadow-xs ring-1 ring-border/70 dark:bg-elevated dark:ring-white/10"
                        />
                      ) : null}
                      {modeOption.label}
                    </button>
                  );
                })}
              </div>

              {spacingMode !== "auto" || customLayout ? (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-border bg-canvas px-2.5 py-1 text-xs font-semibold text-ink-muted transition hover:border-accent/40 hover:text-ink dark:border-white/[0.08]"
                >
                  <RotateCcw aria-hidden="true" className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              ) : null}
            </div>

            <FitStatusBadge metrics={overflow.metrics} optimizing={optimizing} />
          </div>

          {spacingMode === "standard" || spacingMode === "relaxed" ? (
            <div className="grid gap-3 border-t border-border/80 pt-3 sm:grid-cols-4 dark:border-white/[0.08]">
              {(
                [
                  ["font_size", "Body size", 9, 13, 0.25, "pt", activeLayout.font_size],
                  [
                    "line_height",
                    "Line height",
                    1.15,
                    1.7,
                    0.02,
                    "",
                    activeLayout.line_height ?? 1.42,
                  ],
                  ["margin_mm", "Margins", 8, 25, 1, "mm", activeLayout.margin_mm],
                  ["section_gap", "Section gap", 6, 32, 1, "px", activeLayout.section_gap],
                ] as const
              ).map(([key, label, min, max, step, unit, val]) => (
                <label
                  key={key}
                  className="grid gap-1 text-[11px] font-semibold text-ink-muted"
                >
                  <span className="flex justify-between tabular-nums">
                    <span>{label}</span>
                    <span className="text-ink">
                      {val}
                      {unit}
                    </span>
                  </span>
                  <input
                    className="h-5 accent-accent"
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={val}
                    onChange={(event) =>
                      updateManualLayout({
                        [key]: event.target.valueAsNumber,
                      } as Partial<ResumeLayout>)
                    }
                  />
                </label>
              ))}
            </div>
          ) : null}
        </div>

        <div className="mx-auto max-w-[calc(210mm+3rem)]">
          <div className="studio-desk-bg rounded-3xl border border-border p-3 shadow-sm sm:p-6 print:rounded-none print:border-0 print:bg-white print:p-0 print:shadow-none">
            <ResumeRenderer
              key={templateId}
              templateId={templateId}
              spacingMode={spacingMode}
              content={previewContent}
              onOverflowChange={handleOverflow}
              onOptimizingChange={handleOptimizing}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

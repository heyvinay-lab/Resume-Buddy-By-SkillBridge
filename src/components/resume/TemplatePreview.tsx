"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Plus, Printer } from "lucide-react";
import { ContextualPageHeader } from "@/components/navigation/ContextualPageHeader";
import { MarketingHeader } from "@/components/navigation/MarketingHeader";
import {
  ResumeRenderer,
  type OverflowReport,
} from "@/components/templates/ResumeRenderer";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { readAuthHint, subscribeAuthHint } from "@/lib/auth/session-hint";
import { SNAPPY_SPRING } from "@/lib/motion";
import { SAMPLE_PORTFOLIO_RESUME } from "@/lib/sample-resume";
import type { ResumeTemplateId, SpacingMode } from "@/types/resume";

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

export function TemplatePreview({ initialTemplate }: { initialTemplate: ResumeTemplateId }) {
  const hasSessionHint = useSyncExternalStore(
    subscribeAuthHint,
    readAuthHint,
    () => false
  );
  const [templateId, setTemplateId] = useState<ResumeTemplateId>(initialTemplate);
  const [spacingMode, setSpacingMode] = useState<SpacingMode>("auto");
  const [overflow, setOverflow] = useState<OverflowReport>({
    overflows: false,
    heightMm: 297,
    isA4Width: true,
  });

  const handleOverflow = useCallback((report: OverflowReport) => {
    setOverflow((prev) =>
      prev.overflows === report.overflows &&
      prev.heightMm === report.heightMm &&
      prev.isA4Width === report.isA4Width
        ? prev
        : report
    );
  }, []);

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
          subtitle="Compare all eight A4 layouts, adjust density, and verify 1-page fit before starting."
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
                href="/create?mode=blank"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-purple-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                Create with template
              </Link>
            </>
          }
        />

        {/* Compact Template Controls Strip */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3 shadow-2xs dark:border-white/[0.08] print:hidden">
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
              {(["auto", "compact", "standard", "relaxed"] as const).map(
                (mode) => {
                  const active = spacingMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSpacingMode(mode)}
                      className={`relative z-10 min-h-8 rounded-lg px-2.5 py-1 text-xs capitalize transition-colors ${
                        active
                          ? "font-semibold text-accent dark:text-purple-300"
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
                      {mode === "auto" ? "Auto Fit" : mode}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {overflow.overflows ? (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold tabular-nums text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300"
            >
              <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
              {overflow.heightMm}mm (&gt;297mm)
            </span>
          ) : (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold tabular-nums text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              {overflow.heightMm}mm / 297mm
            </span>
          )}
        </div>

        <div className="mx-auto max-w-[calc(210mm+3rem)]">
          <div className="studio-desk-bg rounded-3xl border border-border p-3 shadow-sm sm:p-6 print:rounded-none print:border-0 print:bg-white print:p-0 print:shadow-none">
            <ResumeRenderer
              templateId={templateId}
              spacingMode={spacingMode}
              content={SAMPLE_PORTFOLIO_RESUME}
              onOverflowChange={handleOverflow}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

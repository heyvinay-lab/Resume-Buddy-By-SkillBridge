"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Printer,
} from "lucide-react";
import {
  ResumeRenderer,
  type OverflowReport,
} from "@/components/templates/ResumeRenderer";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { ThemeSwitcher } from "@/components/theme/ThemeSwitcher";
import { BrandMark } from "@/components/ui/MotionPrimitives";
import { SNAPPY_SPRING } from "@/lib/motion";
import { SAMPLE_PORTFOLIO_RESUME } from "@/lib/sample-resume";
import type { ResumeTemplateId, SpacingMode } from "@/types/resume";

export default function TemplatePreviewPage() {
  const [templateId, setTemplateId] = useState<ResumeTemplateId>("portfolio-v1");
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

  return (
    <div className="min-h-screen bg-canvas pb-14 text-ink print:min-h-0 print:bg-white print:pb-0">
      {/* Top Preview Toolbar */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-surface/85 px-4 py-3 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#14141B]/85 print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted transition hover:border-ink/30 hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Link>
            <div className="flex items-center gap-2">
              <BrandMark size={26} />
              <div>
                <p className="text-[11px] font-semibold text-accent dark:text-purple-300">
                  Template Showcase
                </p>
                <h1 className="font-display text-sm font-bold text-ink">
                  Live A4 Preview
                </h1>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ThemeSwitcher layoutId="preview-theme-pill" />

            <select
              aria-label="Select template"
              value={templateId}
              onChange={(e) =>
                setTemplateId(e.target.value as ResumeTemplateId)
              }
              className="rounded-xl border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
            >
              {TEMPLATE_REGISTRY.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>

            <div className="relative flex items-center gap-1 rounded-xl border border-border bg-canvas p-0.5 dark:border-white/[0.08] dark:bg-[#0B0B0F]">
              {(["auto", "compact", "standard", "relaxed"] as const).map(
                (mode) => {
                  const active = spacingMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setSpacingMode(mode)}
                      className={`relative z-10 rounded-lg px-2.5 py-1 text-xs capitalize transition-colors ${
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

            {!overflow.isA4Width ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-canvas px-2.5 py-1 text-xs font-medium text-ink-muted">
                Mobile View (A4 1-page on print)
              </span>
            ) : overflow.overflows ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                {overflow.heightMm}mm (&gt;297mm)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                {overflow.heightMm}mm / 297mm
              </span>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-1.5 text-xs font-semibold text-canvas transition hover:opacity-90"
            >
              <Printer className="h-3.5 w-3.5" />
              Export PDF
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto mt-6 max-w-[calc(210mm+3rem)] px-2 sm:px-4 print:mt-0 print:max-w-[210mm] print:p-0">
        <div className="studio-desk-bg rounded-3xl border border-border p-3 shadow-sm sm:p-6 print:rounded-none print:border-0 print:bg-white print:p-0 print:shadow-none">
          <ResumeRenderer
            templateId={templateId}
            spacingMode={spacingMode}
            content={SAMPLE_PORTFOLIO_RESUME}
            onOverflowChange={handleOverflow}
          />
        </div>
      </main>
    </div>
  );
}

"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowRight, FolderOpen, Link2, Sparkles } from "lucide-react";
import { AuthAwareLink } from "@/components/home/AuthAwareLink";
import { ResumeThumbnail } from "@/components/resume/ResumeThumbnail";
import { SAMPLE_PORTFOLIO_RESUME } from "@/lib/sample-resume";
import type { ResumeTemplateId } from "@/types/resume";

interface StageSpec {
  id: string;
  step: string;
  title: string;
  templateId: ResumeTemplateId;
  templateLabel: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  requiresAuth: boolean;
  icon: typeof FolderOpen;
}

const STAGES: readonly StageSpec[] = [
  {
    id: "profile",
    step: "01",
    title: "Capture your permanent profile",
    templateId: "classic-ats",
    templateLabel: "Classic ATS · A4 Auto-Fit",
    description:
      "Import an existing PDF or DOCX up to 4 MiB, paste LinkedIn notes, or fill four quick prompts. Your verified career history never gets overwritten.",
    ctaLabel: "Import an existing resume",
    ctaHref: "/create?mode=import",
    requiresAuth: true,
    icon: FolderOpen,
  },
  {
    id: "tailor",
    step: "02",
    title: "Tailor cleanly to every job description",
    templateId: "technical",
    templateLabel: "Technical · Keyword Match",
    description:
      "Paste any role description to rank relevant projects and experience. Review bullet diffs side by side and inspect deterministic ATS keyword coverage.",
    ctaLabel: "Try job tailoring",
    ctaHref: "/tailor",
    requiresAuth: true,
    icon: Sparkles,
  },
  {
    id: "share",
    step: "03",
    title: "Export selectable PDFs or share a live link",
    templateId: "portfolio-v1",
    templateLabel: "Portfolio Two-Column · Live Link",
    description:
      "Switch cleanly across 8 layouts with Auto-Fit on Page 1. Export pure-text A4 PDFs or publish a private revocable link with field-level contact controls.",
    ctaLabel: "Browse all 8 templates",
    ctaHref: "/preview",
    requiresAuth: false,
    icon: Link2,
  },
] as const;

export function HomeStudioShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const current = STAGES[activeIndex] ?? STAGES[0];

  const activateAndFocus = (nextIndex: number) => {
    setActiveIndex(nextIndex);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      activateAndFocus((index + 1) % STAGES.length);
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      activateAndFocus((index - 1 + STAGES.length) % STAGES.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      activateAndFocus(0);
    } else if (event.key === "End") {
      event.preventDefault();
      activateAndFocus(STAGES.length - 1);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch lg:gap-8">
      {/* Left Interactive Stage Index */}
      <div
        role="tablist"
        aria-label="Resume Buddy workflow stages"
        className="flex flex-col justify-between gap-3 lg:col-span-5"
      >
        {STAGES.map((stage, index) => {
          const selected = index === activeIndex;
          const Icon = stage.icon;
          return (
            <button
              key={stage.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`stage-tab-${stage.id}`}
              type="button"
              role="tab"
              tabIndex={selected ? 0 : -1}
              aria-selected={selected}
              aria-controls={`stage-panel-${stage.id}`}
              onClick={() => setActiveIndex(index)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`group flex w-full cursor-pointer flex-col rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:p-5 ${
                selected
                  ? "border-accent/45 bg-surface shadow-[0_14px_34px_-16px_rgba(127,19,236,0.2)] dark:border-purple-400/40 dark:bg-elevated"
                  : "border-border/85 bg-surface/55 hover:border-border hover:bg-surface dark:border-white/[0.08] dark:bg-surface/40 dark:hover:bg-surface/80"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  <span
                    className={
                      selected
                        ? "text-accent dark:text-purple-300"
                        : "text-ink-muted"
                    }
                  >
                    {stage.step}
                  </span>
                  <span aria-hidden="true">/</span>
                  <span>Stage</span>
                </span>
                <Icon
                  aria-hidden="true"
                  className={`size-4 shrink-0 transition-colors duration-150 ${
                    selected
                      ? "text-accent dark:text-purple-300"
                      : "text-ink-muted group-hover:text-ink"
                  }`}
                />
              </div>

              <h3 className="mt-2 font-display text-base font-bold tracking-tight text-ink sm:text-lg">
                {stage.title}
              </h3>

              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                {stage.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Right Crisp A4 Studio Drafting Preview */}
      <div
        id={`stage-panel-${current.id}`}
        role="tabpanel"
        aria-labelledby={`stage-tab-${current.id}`}
        className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border bg-surface shadow-[0_20px_48px_-24px_rgba(20,20,19,0.14)] dark:border-white/[0.09] dark:shadow-[0_24px_54px_-18px_rgba(0,0,0,0.7)] lg:col-span-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 px-4 py-3 sm:px-6 dark:border-white/[0.08]">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-accent dark:bg-purple-400"
            />
            <span className="truncate font-display text-xs font-semibold text-ink sm:text-sm">
              {current.templateLabel}
            </span>
          </div>

          {current.requiresAuth ? (
            <AuthAwareLink
              href={current.ctaHref}
              className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:text-purple-300"
            >
              <span>{current.ctaLabel}</span>
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </AuthAwareLink>
          ) : (
            <Link
              href={current.ctaHref}
              prefetch={false}
              className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:text-purple-300"
            >
              <span>{current.ctaLabel}</span>
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          )}
        </div>

        <div className="studio-desk-bg relative flex-1 overflow-hidden p-4 sm:p-6">
          <div className="mx-auto max-w-[460px]">
            <div className="aspect-[210/235] overflow-hidden rounded-xl border border-border/80 bg-white shadow-lg dark:border-white/15">
              <ResumeThumbnail
                key={current.templateId}
                templateId={current.templateId}
                spacingMode="auto"
                content={SAMPLE_PORTFOLIO_RESUME}
                className="rounded-none border-0 shadow-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

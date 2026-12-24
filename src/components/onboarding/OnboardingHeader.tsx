"use client";

import {
  Check,
  CheckCircle2,
  ChevronDown,
  CloudOff,
  Loader2,
  LogOut,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { HeaderFrame } from "@/components/navigation/HeaderFrame";
import { ThemeSwitcher } from "@/components/navigation/ThemeSwitcher";
import type { GuidedSectionId, SectionGuidance } from "@/features/onboarding/data/sectionRules";
import type { LocalSaveStatus } from "@/features/onboarding/hooks/useOnboardingDraft";
import type { OnboardingStage } from "@/features/onboarding/schemas/onboardingSchema";

const STAGES: ReadonlyArray<{
  stage: OnboardingStage;
  step: number;
  label: string;
}> = [
  { stage: "welcome", step: 1, label: "Welcome" },
  { stage: "details", step: 2, label: "Your Details" },
  { stage: "review", step: 3, label: "Review" },
];

const ORDER: Record<OnboardingStage, number> = {
  welcome: 1,
  details: 2,
  review: 3,
};

interface OnboardingHeaderProps {
  stage: OnboardingStage;
  highestStageReached: OnboardingStage;
  navMode: "stages" | "sections";
  sections?: SectionGuidance[];
  currentSection?: GuidedSectionId;
  completedSectionIds?: Set<GuidedSectionId>;
  hasMeaningfulDraft?: boolean;
  onSelectStage: (stage: OnboardingStage) => void;
  onSelectSection?: (section: GuidedSectionId) => void;
  onSkip: () => void;
  onSaveAndExit?: () => void;
  skipping?: boolean;
  saveStatus?: LocalSaveStatus;
}

function SaveStatusBadge({ status }: { status?: LocalSaveStatus }) {
  if (!status || status === "idle") return null;

  if (status === "saving") {
    return (
      <span className="hidden items-center gap-1 text-[11px] font-medium text-ink-muted md:inline-flex">
        <Loader2 aria-hidden="true" className="h-3 w-3 animate-spin" />
        <span>Saving</span>
      </span>
    );
  }
  if (status === "offline-saved") {
    return (
      <span
        title="Working offline — draft saved safely on this device"
        className="hidden items-center gap-1 text-[11px] font-medium text-amber-700 md:inline-flex dark:text-amber-300"
      >
        <CloudOff aria-hidden="true" className="h-3 w-3" />
        <span>Offline saved</span>
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="hidden text-[11px] font-medium text-red-700 md:inline dark:text-red-300">
        Save failed
      </span>
    );
  }
  return (
    <span className="hidden items-center gap-1 text-[11px] font-medium text-emerald-700 md:inline-flex dark:text-emerald-300">
      <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
      <span>Saved on this device</span>
    </span>
  );
}

export function OnboardingHeader({
  stage,
  highestStageReached,
  navMode,
  sections = [],
  currentSection = "about",
  completedSectionIds,
  hasMeaningfulDraft = false,
  onSelectStage,
  onSelectSection,
  onSkip,
  onSaveAndExit,
  skipping = false,
  saveStatus = "idle",
}: OnboardingHeaderProps) {
  const currentMeta = STAGES.find((s) => s.stage === stage) ?? STAGES[0];
  const currentOrder = ORDER[stage];
  const highestOrder = ORDER[highestStageReached];

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  // Strict single right-hand exit rule:
  // Never render Save & Exit and Skip for now simultaneously.
  const showSaveAndExit =
    stage === "review" ||
    navMode === "sections" ||
    (stage === "details" && hasMeaningfulDraft);

  const totalSectionSteps = sections.length + 1;
  const activeSectionIdx = Math.max(
    0,
    sections.findIndex((s) => s.id === currentSection)
  );
  const activeSectionMeta = sections[activeSectionIdx] ?? sections[0];
  const mobileStepLabel =
    stage === "review"
      ? `Review · ${totalSectionSteps} of ${totalSectionSteps}`
      : navMode === "sections" && activeSectionMeta
        ? `${activeSectionMeta.shortLabel} · ${activeSectionIdx + 1} of ${totalSectionSteps}`
        : `${currentMeta.label} · ${currentMeta.step} of 3`;

  return (
    <HeaderFrame maxWidth="wide" layout="grid" sticky={false} skipToId="main-content">
      {/* LEFT: Single Brand Identity */}
      <div className="flex min-w-0 items-center justify-self-start">
        <BrandIdentity
          href="/dashboard"
          size={22}
          bylineVisibility="sm"
          wordmarkClassName={
            navMode === "sections" || stage === "review"
              ? "hidden min-[460px]:flex"
              : ""
          }
          className="shrink-0"
        />
      </div>

      {/* CENTER: Single Contextual Navigation System */}
      <div
        className={`min-w-0 items-center justify-self-center ${
          navMode === "sections" || stage === "review" ? "flex" : "hidden sm:flex"
        }`}
      >
        {/* Desktop (>= lg): Section-level or Stage-level single pill row */}
        {navMode === "sections" || stage === "review" ? (
          <nav
            aria-label="Resume sections"
            className="rb-liquid-glass-well hidden items-center gap-1 rounded-full border p-1 lg:flex"
          >
            {sections.map((section) => {
              const isActive = stage === "details" && section.id === currentSection;
              const isDone =
                stage === "review" || (completedSectionIds?.has(section.id) ?? false);
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => onSelectSection?.(section.id)}
                  aria-current={isActive ? "step" : undefined}
                  className={`inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                    isActive
                      ? "bg-primary text-primary-ink shadow-2xs"
                      : isDone
                        ? "text-accent hover:bg-surface dark:text-emerald-300 dark:hover:bg-white/[0.06]"
                        : "text-ink-muted hover:bg-surface hover:text-ink dark:hover:bg-white/[0.06]"
                  }`}
                >
                  {isDone && !isActive ? (
                    <Check aria-hidden="true" className="h-3 w-3 shrink-0" />
                  ) : null}
                  <span>{section.shortLabel}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onSelectStage("review")}
              aria-current={stage === "review" ? "step" : undefined}
              className={`inline-flex min-h-8 items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                stage === "review"
                  ? "bg-primary text-primary-ink shadow-2xs"
                  : "text-ink-muted hover:bg-surface hover:text-ink dark:hover:bg-white/[0.06]"
              }`}
            >
              Review
            </button>
          </nav>
        ) : (
          <nav
            aria-label="Onboarding progress"
            className="rb-liquid-glass-well hidden items-center gap-1 rounded-full border p-1 sm:flex"
          >
            {STAGES.map((item, idx) => {
              const isCurrent = item.stage === stage;
              const isDone = item.step < currentOrder;
              const clickable = item.step <= highestOrder;
              return (
                <div key={item.stage} className="flex items-center">
                  <button
                    type="button"
                    disabled={!clickable}
                    onClick={() => clickable && onSelectStage(item.stage)}
                    aria-current={isCurrent ? "step" : undefined}
                    className={`inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                      isCurrent
                        ? "bg-primary text-primary-ink shadow-2xs"
                        : isDone
                          ? "text-accent hover:text-emerald-800 dark:text-emerald-300"
                          : clickable
                            ? "text-ink-muted hover:text-ink"
                            : "cursor-default text-ink-muted/60"
                    }`}
                  >
                    {isDone ? (
                      <Check aria-hidden="true" className="h-3 w-3 shrink-0" />
                    ) : null}
                    <span>{item.label}</span>
                  </button>
                  {idx < STAGES.length - 1 ? (
                    <span aria-hidden="true" className="px-1 text-xs text-ink-muted/55">
                      —
                    </span>
                  ) : null}
                </div>
              );
            })}
          </nav>
        )}

        {/* Mobile / Tablet compact section & progress indicator */}
        <div
          ref={mobileMenuRef}
          className={`relative ${
            navMode === "sections" || stage === "review" ? "lg:hidden" : "sm:hidden"
          }`}
        >
          {navMode === "sections" || stage === "review" ? (
            <>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border/85 bg-canvas/90 px-3 py-1 text-xs font-semibold text-ink transition-colors hover:border-accent/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/[0.1] dark:bg-[#0B0B0F]"
              >
                <span className="truncate max-w-[140px] min-[390px]:max-w-[180px]">
                  {mobileStepLabel}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform duration-150 ${
                    mobileMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {mobileMenuOpen ? (
                <div
                  role="menu"
                  aria-label="Jump to resume section"
                  className="absolute top-full left-1/2 z-50 mt-2 w-56 -translate-x-1/2 rounded-2xl border border-border bg-elevated p-1.5 shadow-lg dark:border-white/[0.12] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.8)]"
                >
                  {sections.map((section, idx) => {
                    const isActive = stage === "details" && section.id === currentSection;
                    const isDone =
                      stage === "review" || (completedSectionIds?.has(section.id) ?? false);
                    return (
                      <button
                        key={section.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isActive}
                        onClick={() => {
                          onSelectSection?.(section.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                          isActive
                            ? "bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-200"
                            : "text-ink hover:bg-canvas"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="tabular-nums text-ink-muted">{idx + 1}.</span>
                          <span>{section.shortLabel}</span>
                        </span>
                        {isDone ? (
                          <Check
                            aria-hidden="true"
                            className="h-3.5 w-3.5 text-accent dark:text-emerald-300"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={stage === "review"}
                    onClick={() => {
                      onSelectStage("review");
                      setMobileMenuOpen(false);
                    }}
                    className={`mt-0.5 flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border-t border-border/70 px-3 py-2 text-left text-xs font-semibold transition-colors dark:border-white/[0.08] ${
                      stage === "review"
                        ? "bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-200"
                        : "text-ink hover:bg-canvas"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="tabular-nums text-ink-muted">{totalSectionSteps}.</span>
                      <span>Review resume</span>
                    </span>
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <span className="hidden truncate text-xs font-semibold text-ink-muted min-[520px]:inline">
              {mobileStepLabel}
            </span>
          )}
        </div>
      </div>

      {/* RIGHT: Single Context-Aware Exit Action + Save State + Theme Switcher */}
      <div className="flex min-w-0 items-center justify-end gap-1.5 justify-self-end sm:gap-2">
        {showSaveAndExit ? <SaveStatusBadge status={saveStatus} /> : null}

        <ThemeSwitcher compact variant="dropdown" />

        {showSaveAndExit && onSaveAndExit ? (
          <button
            type="button"
            onClick={onSaveAndExit}
            aria-label="Save & Exit"
            className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-accent/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:min-h-9 dark:border-white/10 dark:bg-elevated"
          >
            <LogOut aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
            <span className="hidden min-[460px]:inline">Save &amp; Exit</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onSkip}
            disabled={skipping}
            aria-label="Skip for now"
            className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted transition-colors hover:border-accent/45 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-60 sm:min-h-9 sm:px-3.5 dark:border-white/10 dark:bg-elevated dark:hover:text-ink"
          >
            {skipping ? (
              "Skipping…"
            ) : (
              <>
                <span className="hidden min-[360px]:inline">Skip for now</span>
                <span className="min-[360px]:hidden">Skip</span>
              </>
            )}
          </button>
        )}
      </div>
    </HeaderFrame>
  );
}

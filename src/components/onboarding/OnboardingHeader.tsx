"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { HeaderFrame } from "@/components/navigation/HeaderFrame";
import { ThemeSwitcher } from "@/components/navigation/ThemeSwitcher";
import type { OnboardingBeat } from "@/components/onboarding/onboarding-types";
import { SNAPPY_SPRING } from "@/lib/motion";

const BEATS: ReadonlyArray<{ beat: OnboardingBeat; label: string }> = [
  { beat: 1, label: "Studio" },
  { beat: 2, label: "Profile" },
  { beat: 3, label: "Preview" },
];

interface OnboardingHeaderProps {
  beat: OnboardingBeat;
  highestUnlocked: OnboardingBeat;
  onSelectBeat: (beat: OnboardingBeat) => void;
  onSkip: () => void;
  skipping?: boolean;
}

export function OnboardingHeader({
  beat,
  highestUnlocked,
  onSelectBeat,
  onSkip,
  skipping = false,
}: OnboardingHeaderProps) {
  const activeLabel = BEATS.find((b) => b.beat === beat)?.label ?? "Studio";

  return (
    <HeaderFrame maxWidth="7xl" sticky skipToId="main-content">
      <BrandIdentity
        href="/dashboard"
        size={26}
        bylineVisibility="xl"
        className="shrink-0"
      />

      {/* Mobile: clean 3-segment spring pill bar */}
      <div className="flex min-w-0 flex-1 flex-col items-center gap-1 px-1.5 sm:hidden">
        <div
          aria-label={`Onboarding step ${beat} of 3: ${activeLabel}`}
          className="grid w-full max-w-[104px] grid-cols-3 gap-1"
        >
          {BEATS.map((item) => {
            const filled = item.beat <= beat;
            const current = item.beat === beat;
            return (
              <div
                key={item.beat}
                className="relative h-1.5 overflow-hidden rounded-full bg-border dark:bg-white/12"
              >
                {filled ? (
                  <motion.div
                    initial={false}
                    animate={{
                      scaleX: 1,
                      opacity: current ? 1 : 0.72,
                    }}
                    transition={SNAPPY_SPRING}
                    style={{ transformOrigin: "left center" }}
                    className="h-full w-full rounded-full bg-accent dark:bg-purple-400"
                  />
                ) : null}
              </div>
            );
          })}
        </div>
        <span className="truncate text-[11px] font-semibold text-ink-muted">
          {beat}/3 · {activeLabel}
        </span>
      </div>

      {/* Tablet / Desktop: Labeled 3-beat progress stepper */}
      <nav
        aria-label="Onboarding progress"
        className="hidden items-center gap-1 rounded-full border border-border/85 bg-canvas/85 p-1 sm:flex dark:border-white/[0.08] dark:bg-[#0B0B0F]"
      >
        {BEATS.map((item, idx) => {
          const isCurrent = item.beat === beat;
          const isDone = item.beat < beat;
          const clickable = item.beat <= highestUnlocked;
          return (
            <div key={item.beat} className="flex items-center">
              <button
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onSelectBeat(item.beat)}
                aria-current={isCurrent ? "step" : undefined}
                className={`relative isolate inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                  isCurrent
                    ? "text-white"
                    : isDone
                      ? "text-accent hover:text-purple-700 dark:text-purple-300"
                      : clickable
                        ? "text-ink-muted hover:text-ink"
                        : "cursor-default text-ink-muted/60"
                }`}
              >
                {isCurrent ? (
                  <motion.span
                    layoutId="onboarding-stepper-active"
                    transition={SNAPPY_SPRING}
                    className="absolute inset-0 -z-10 rounded-full bg-accent shadow-xs"
                  />
                ) : null}
                {isDone ? (
                  <Check aria-hidden="true" className="h-3 w-3 shrink-0" />
                ) : (
                  <span className="tabular-nums">{item.beat}.</span>
                )}
                <span>{item.label}</span>
              </button>

              {idx < BEATS.length - 1 ? (
                <div
                  aria-hidden="true"
                  className="mx-1 h-1 w-4 overflow-hidden rounded-full bg-border md:w-6 dark:bg-white/12"
                >
                  <motion.div
                    initial={false}
                    animate={{ width: beat > item.beat ? "100%" : "0%" }}
                    transition={SNAPPY_SPRING}
                    className="h-full rounded-full bg-accent dark:bg-purple-400"
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <ThemeSwitcher
          variant="adaptive"
          layoutId="onboarding-theme-pill"
        />
        <button
          type="button"
          onClick={onSkip}
          disabled={skipping}
          className="inline-flex min-h-9 items-center whitespace-nowrap rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-muted transition hover:border-accent/40 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-60 sm:px-3 dark:border-white/10 dark:bg-elevated dark:hover:text-ink"
        >
          {skipping ? "Skipping…" : "Skip for now"}
        </button>
      </div>
    </HeaderFrame>
  );
}

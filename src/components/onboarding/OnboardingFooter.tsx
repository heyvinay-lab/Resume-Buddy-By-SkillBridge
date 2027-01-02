"use client";

import { ArrowLeft, ArrowRight, Eye, Loader2 } from "lucide-react";

interface OnboardingFooterProps {
  backLabel: string;
  onBack: () => void;
  backDisabled?: boolean;
  skipLabel?: string;
  onSkipSection?: () => void;
  mobileCenterAction?: {
    label: string;
    onClick: () => void;
  };
  primaryLabel?: string;
  primaryType?: "button" | "submit";
  onPrimaryClick?: () => void;
  primaryDisabled?: boolean;
  primaryBusy?: boolean;
  primaryBusyLabel?: string;
  mobileSticky?: boolean;
}

/**
 * Single predictable contextual action bar for /onboarding:
 * - Desktop: left secondary back action | right optional skip + primary forward action.
 * - Mobile/tablet: safe-area compliant reachable action bar supporting Back | Preview | Continue.
 */
export function OnboardingFooter({
  backLabel,
  onBack,
  backDisabled = false,
  skipLabel,
  onSkipSection,
  mobileCenterAction,
  primaryLabel,
  primaryType = "button",
  onPrimaryClick,
  primaryDisabled = false,
  primaryBusy = false,
  primaryBusyLabel,
  mobileSticky = false,
}: OnboardingFooterProps) {
  return (
    <footer
      aria-label="Onboarding actions"
      className={`border-t border-border/80 bg-surface/95 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#14141B]/95 ${
        mobileSticky ? "sticky bottom-0 z-30 lg:static" : ""
      }`}
    >
      <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-2 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 lg:py-3">
        <button
          type="button"
          onClick={onBack}
          disabled={backDisabled}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors duration-120 hover:border-accent/45 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 dark:border-white/[0.12] dark:bg-elevated"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">{backLabel}</span>
          <span className="sm:hidden">Back</span>
        </button>

        {mobileCenterAction ? (
          <button
            type="button"
            onClick={mobileCenterAction.onClick}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-accent/35 bg-accent-soft/60 px-3 text-xs font-semibold text-accent transition-colors duration-120 hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 lg:hidden dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200"
          >
            <Eye aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>{mobileCenterAction.label}</span>
          </button>
        ) : null}

        <div className="flex items-center gap-2 sm:gap-3">
          {skipLabel && onSkipSection ? (
            <button
              type="button"
              onClick={onSkipSection}
              className="hidden min-h-[44px] items-center justify-center rounded-xl px-3 text-xs font-semibold text-ink-muted transition-colors duration-120 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:inline-flex"
            >
              {skipLabel}
            </button>
          ) : null}

          {primaryLabel ? (
            <button
              type={primaryType}
              onClick={primaryType === "button" ? onPrimaryClick : undefined}
              disabled={primaryDisabled || primaryBusy}
              aria-busy={primaryBusy}
              className="inline-flex min-h-[44px] sm:min-h-[46px] items-center justify-center gap-2 rounded-xl bg-primary px-4 sm:px-5 text-xs sm:text-sm font-semibold text-primary-ink shadow-xs transition-[background-color,transform] duration-120 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {primaryBusy ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin shrink-0" />
                  <span>{primaryBusyLabel ?? primaryLabel}</span>
                </>
              ) : (
                <>
                  <span>{primaryLabel}</span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                </>
              )}
            </button>
          ) : null}
        </div>
      </div>
    </footer>
  );
}

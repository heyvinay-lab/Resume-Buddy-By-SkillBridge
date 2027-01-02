"use client";

import type { ReactNode } from "react";

interface OnboardingShellProps {
  header: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Row-participating CSS Grid shell for /onboarding:
 * - On desktop/laptop viewports (>= lg width and >= 660px height), locks to
 *   100dvh with intrinsic Header (Row 1), scrollable/split Workspace (Row 2),
 *   and contextual Footer (Row 3) so the header never overlaps scrolled form rows.
 * - On mobile, tablets, short landscape windows (< 660px tall), or high zoom,
 *   relaxes cleanly to natural document flow while preserving safe-area spacing.
 */
export function OnboardingShell({
  header,
  children,
  footer,
}: OnboardingShellProps) {
  return (
    <div className="onboarding-shell grid min-h-[100dvh] grid-rows-[auto_minmax(0,1fr)_auto] bg-canvas text-ink overflow-x-clip lg:[@media(min-height:660px)]:h-[100dvh] lg:[@media(min-height:660px)]:overflow-hidden">
      <div className="min-w-0 shrink-0">{header}</div>
      <main
        id="main-content"
        className="onboarding-workspace flex min-h-0 min-w-0 flex-col overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 lg:[@media(min-height:660px)]:overflow-hidden lg:py-4"
      >
        {children}
      </main>
      {footer ? <div className="min-w-0 shrink-0">{footer}</div> : <div />}
    </div>
  );
}

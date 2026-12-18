import type { ReactNode } from "react";

interface HeaderFrameProps {
  children: ReactNode;
  maxWidth?: "6xl" | "7xl" | "public";
  sticky?: boolean;
  skipToId?: string;
  skipLabel?: string;
  className?: string;
  innerClassName?: string;
}

const MAX_WIDTH_CLASS = {
  "6xl": "max-w-6xl",
  "7xl": "max-w-7xl",
  public: "max-w-[calc(210mm+3rem)]",
} as const;

export function HeaderFrame({
  children,
  maxWidth = "6xl",
  sticky = true,
  skipToId,
  skipLabel = "Skip to content",
  className = "",
  innerClassName = "",
}: HeaderFrameProps) {
  return (
    <header
      className={`${
        sticky ? "sticky top-0 z-40" : "relative z-30"
      } pointer-events-none px-3 pt-3 sm:px-6 sm:pt-4 print:hidden ${className}`}
    >
      {skipToId ? (
        <a
          href={`#${skipToId}`}
          className="sr-only pointer-events-auto rounded-full bg-surface px-4 py-2 text-xs font-semibold text-ink shadow-md ring-2 ring-accent focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 dark:bg-elevated"
        >
          {skipLabel}
        </a>
      ) : null}
      <div
        className={`pointer-events-auto mx-auto flex h-14 w-full items-center justify-between gap-2 rounded-full border border-border/90 bg-surface/90 px-3 shadow-[0_8px_28px_-12px_rgba(20,20,19,0.12)] backdrop-blur-md transition-colors duration-150 dark:border-white/[0.11] dark:bg-[#14141B]/90 dark:shadow-[0_14px_34px_-12px_rgba(0,0,0,0.7)] sm:h-[60px] sm:gap-3 sm:px-4 ${MAX_WIDTH_CLASS[maxWidth]} ${innerClassName}`}
      >
        {children}
      </div>
    </header>
  );
}

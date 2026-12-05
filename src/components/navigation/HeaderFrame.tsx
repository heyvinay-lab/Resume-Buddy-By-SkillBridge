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
      } border-b border-border/80 bg-surface/92 backdrop-blur-md transition-colors duration-150 dark:border-white/[0.08] dark:bg-[#14141B]/92 print:hidden ${className}`}
    >
      {skipToId ? (
        <a
          href={`#${skipToId}`}
          className="sr-only rounded-lg bg-surface px-3 py-2 text-xs font-semibold text-ink shadow-md ring-2 ring-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
        >
          {skipLabel}
        </a>
      ) : null}
      <div
        className={`mx-auto flex h-14 w-full items-center justify-between gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6 lg:px-8 ${MAX_WIDTH_CLASS[maxWidth]} ${innerClassName}`}
      >
        {children}
      </div>
    </header>
  );
}

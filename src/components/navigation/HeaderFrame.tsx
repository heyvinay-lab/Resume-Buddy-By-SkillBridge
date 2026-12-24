import type { ReactNode } from "react";

interface HeaderFrameProps {
  children: ReactNode;
  maxWidth?: "6xl" | "7xl" | "public" | "wide";
  layout?: "flex" | "grid";
  sticky?: boolean;
  skipToId?: string;
  skipLabel?: string;
  className?: string;
  innerClassName?: string;
}

const MAX_WIDTH_CLASS = {
  "6xl": "max-w-[1680px]",
  "7xl": "max-w-[1680px]",
  public: "max-w-[1680px]",
  wide: "max-w-[1680px]",
} as const;

export function HeaderFrame({
  children,
  maxWidth = "6xl",
  layout = "flex",
  sticky = true,
  skipToId,
  skipLabel = "Skip to content",
  className = "",
  innerClassName = "",
}: HeaderFrameProps) {
  const layoutClass =
    layout === "grid"
      ? "flex items-center justify-between gap-2 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3"
      : "flex items-center justify-between gap-2 sm:gap-3";

  return (
    <header
      className={`${
        sticky ? "sticky top-0 z-40" : "relative z-30"
      } pointer-events-none px-3 pt-3 sm:px-4 sm:pt-3.5 print:hidden ${className}`}
    >
      {skipToId ? (
        <a
          href={`#${skipToId}`}
          className="sr-only pointer-events-auto rounded-full rb-liquid-glass border px-4 py-2 text-xs font-semibold text-ink focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50"
        >
          {skipLabel}
        </a>
      ) : null}
      <div
        className={`rb-liquid-glass pointer-events-auto mx-auto h-14 w-full rounded-full border px-3 backdrop-blur-md transition-[background-color,border-color] duration-150 sm:h-[60px] sm:px-4 ${layoutClass} ${MAX_WIDTH_CLASS[maxWidth]} ${innerClassName}`}
      >
        {children}
      </div>
    </header>
  );
}

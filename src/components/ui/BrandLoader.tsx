import { Logo } from "@/components/ui/Logo";

type BrandLoaderVariant = "screen" | "card" | "pill" | "inline";

interface BrandLoaderProps {
  variant?: BrandLoaderVariant;
  label?: string;
  sublabel?: string;
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export function BrandLoader({
  variant = "card",
  label = "Loading…",
  sublabel,
  size,
  showWordmark,
  className = "",
}: BrandLoaderProps) {
  const renderWordmark = showWordmark ?? variant === "screen";

  if (variant === "screen") {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`flex min-h-screen flex-col items-center justify-center gap-5 bg-canvas px-4 text-center text-ink ${className}`.trim()}
      >
        <div className="flex flex-col items-center gap-3.5">
          <div className="relative flex items-center justify-center">
            <span
              aria-hidden="true"
              className="rb-logo-halo pointer-events-none absolute -inset-3 rounded-full bg-emerald-400/15 dark:bg-emerald-400/12"
            />
            <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-border/90 bg-surface shadow-[0_12px_32px_-12px_rgba(20,20,19,0.16)] dark:border-white/[0.11] dark:bg-[#14141B] dark:shadow-[0_16px_38px_-12px_rgba(0,0,0,0.7)]">
              <Logo size={size ?? 34} motion="loading" />
            </div>
          </div>

          {renderWordmark ? (
            <div className="rb-brand-wordmark-enter flex flex-col items-center leading-none">
              <span className="font-display text-lg font-semibold tracking-tight text-ink">
                Resume Buddy
              </span>
              <span className="mt-1 text-[11px] font-medium text-ink-muted">
                by SkillBridge
              </span>
            </div>
          ) : null}
        </div>

        <div className="space-y-1">
          <p className="text-sm font-medium text-ink-muted">{label}</p>
          {sublabel ? (
            <p className="text-xs text-ink-muted/80">{sublabel}</p>
          ) : null}
        </div>
      </div>
    );
  }

  if (variant === "pill") {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`inline-flex items-center gap-3 rounded-full border border-border/90 bg-surface/95 px-4 py-2.5 shadow-[0_8px_24px_-10px_rgba(20,20,19,0.14)] backdrop-blur-md dark:border-white/[0.11] dark:bg-[#14141B]/95 ${className}`.trim()}
      >
        <Logo size={size ?? 20} motion="loading" className="shrink-0" />
        <span className="text-sm font-medium text-ink-muted">{label}</span>
      </div>
    );
  }

  if (variant === "inline") {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`inline-flex items-center gap-2.5 text-sm font-medium text-ink-muted ${className}`.trim()}
      >
        <Logo size={size ?? 18} motion="loading" className="shrink-0" />
        <span>{label}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3.5 text-center ${className}`.trim()}
    >
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden="true"
          className="rb-logo-halo pointer-events-none absolute -inset-2.5 rounded-full bg-emerald-400/14 dark:bg-emerald-400/10"
        />
        <div className="relative flex h-13 w-13 items-center justify-center rounded-2xl border border-border/85 bg-surface shadow-xs dark:border-white/[0.1] dark:bg-elevated">
          <Logo size={size ?? 28} motion="loading" />
        </div>
      </div>
      <div className="space-y-0.5">
        <p className="text-sm font-semibold text-ink">{label}</p>
        {sublabel ? (
          <p className="text-xs text-ink-muted">{sublabel}</p>
        ) : null}
      </div>
    </div>
  );
}

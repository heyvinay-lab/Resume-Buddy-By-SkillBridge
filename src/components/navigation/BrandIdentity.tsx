import Link from "next/link";
import { Logo, type LogoMotion } from "@/components/ui/Logo";

interface BrandIdentityProps {
  href?: string | null;
  size?: number;
  bylineVisibility?: "always" | "sm" | "xl" | "never";
  animateLogo?: LogoMotion;
  wordmarkClassName?: string;
  srSuffix?: string;
  className?: string;
}

const BYLINE_CLASS = {
  always: "block",
  sm: "hidden sm:block",
  xl: "hidden xl:block",
  never: "hidden",
} as const;

export function BrandIdentity({
  href = "/",
  size = 30,
  bylineVisibility = "sm",
  animateLogo = "none",
  wordmarkClassName = "",
  srSuffix,
  className = "",
}: BrandIdentityProps) {
  const inner = (
    <>
      <Logo size={size} motion={animateLogo} className="shrink-0" />
      <span
        className={`flex min-w-0 flex-col justify-center whitespace-nowrap ${wordmarkClassName}`}
      >
        <span className="font-display text-base font-semibold leading-tight tracking-tight text-ink min-[360px]:text-lg sm:text-[19px]">
          Resume Buddy
        </span>
        {bylineVisibility !== "never" ? (
          <span
            className={`text-[10px] font-medium leading-tight tracking-[0.01em] text-ink-muted sm:text-[11px] ${BYLINE_CLASS[bylineVisibility]}`}
          >
            by SkillBridge
          </span>
        ) : null}
      </span>
      {srSuffix ? <span className="sr-only"> {srSuffix}</span> : null}
    </>
  );

  if (!href) {
    return (
      <div className={`inline-flex min-w-0 items-center gap-2 min-[360px]:gap-2.5 ${className}`}>
        {inner}
      </div>
    );
  }

  return (
    <Link
      href={href}
      aria-label={href === "/" && !srSuffix ? "Resume Buddy home" : undefined}
      className={`rb-brand-interactive inline-flex min-h-10 min-w-0 items-center gap-2 rounded-xl pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 min-[360px]:gap-2.5 ${className}`}
    >
      {inner}
    </Link>
  );
}

export function BrandLogo() {
  return <BrandIdentity href="/" size={30} bylineVisibility="always" animateLogo="entrance" />;
}

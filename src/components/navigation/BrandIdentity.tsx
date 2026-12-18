import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

interface BrandIdentityProps {
  href?: string | null;
  size?: number;
  bylineVisibility?: "always" | "sm" | "xl" | "never";
  wordmarkClassName?: string;
  srSuffix?: string;
  className?: string;
}

const BYLINE_CLASS = {
  always: "inline",
  sm: "hidden sm:inline",
  xl: "hidden xl:inline",
  never: "hidden",
} as const;

export function BrandIdentity({
  href = "/",
  size = 30,
  bylineVisibility = "sm",
  wordmarkClassName = "",
  srSuffix,
  className = "",
}: BrandIdentityProps) {
  const inner = (
    <>
      <Logo size={size} className="shrink-0" />
      <span className={`flex min-w-0 items-baseline gap-1.5 whitespace-nowrap ${wordmarkClassName}`}>
        <span className="font-display text-base font-semibold tracking-tight text-ink min-[360px]:text-lg sm:text-xl">
          Resume Buddy
        </span>
        {bylineVisibility !== "never" ? (
          <>
            {" "}
            <span
              className={`shrink-0 text-xs font-normal text-ink-muted ${BYLINE_CLASS[bylineVisibility]}`}
            >
              by SkillBridge
            </span>
          </>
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
      className={`inline-flex min-h-10 min-w-0 items-center gap-2 rounded-xl pr-1 transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 min-[360px]:gap-2.5 ${className}`}
    >
      {inner}
    </Link>
  );
}

export function BrandLogo() {
  return <BrandIdentity href="/" size={30} bylineVisibility="sm" />;
}

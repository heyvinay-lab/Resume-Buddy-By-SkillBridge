import Link from "next/link";
import { BrandMark } from "@/components/ui/MotionPrimitives";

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
      <span className="shrink-0">
        <BrandMark size={size} />
      </span>
      <span className={`flex min-w-0 items-baseline gap-1.5 ${wordmarkClassName}`}>
        <span className="whitespace-nowrap font-display text-sm font-bold tracking-tight text-ink min-[360px]:text-base sm:text-lg">
          Resume Buddy
        </span>
        {bylineVisibility !== "never" ? (
          <>
            {" "}
            <span
              className={`shrink-0 whitespace-nowrap text-xs font-medium text-ink-muted ${BYLINE_CLASS[bylineVisibility]}`}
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
      className={`inline-flex min-h-10 min-w-0 items-center gap-2 rounded-xl pr-1 transition-opacity duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 min-[360px]:gap-2.5 ${className}`}
    >
      {inner}
    </Link>
  );
}

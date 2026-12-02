import Link from "next/link";
import { BrandMark } from "@/components/ui/MotionPrimitives";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 h-16 border-b border-border/80 bg-surface/80 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandMark size={30} />
          <div className="flex items-baseline gap-2">
            <span className="font-display text-lg font-bold tracking-tight text-ink">
              Resume Buddy
            </span>
            <span className="hidden text-xs font-medium text-ink-muted sm:inline">
              by SkillBridge
            </span>
          </div>
        </Link>

        <span className="inline-flex items-center rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
          Free Forever
        </span>
      </div>
    </header>
  );
}

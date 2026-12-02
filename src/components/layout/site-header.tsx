import Link from "next/link";
import { ThemeSwitcher } from "@/components/theme/ThemeSwitcher";
import { BrandMark } from "@/components/ui/MotionPrimitives";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 h-16 border-b border-border/80 bg-surface/85 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#14141B]/85">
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

        <div className="flex items-center gap-2.5">
          <ThemeSwitcher layoutId="site-header-theme-pill" />
          <span className="inline-flex items-center rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-xs font-medium text-accent dark:border-purple-400/25 dark:text-purple-300">
            Free Forever
          </span>
        </div>
      </div>
    </header>
  );
}

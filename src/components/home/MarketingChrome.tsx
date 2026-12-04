import Link from "next/link";
import { ThemeSwitcher } from "@/components/theme/ThemeSwitcher";
import { BrandMark } from "@/components/ui/MotionPrimitives";

export const actionClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-accent/15 transition hover:bg-purple-700 active:scale-[0.98]";
export const secondaryClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:hover:border-purple-400/45 dark:hover:text-purple-300";

export function MarketingBrand() {
  return (
    <Link href="/" className="inline-flex shrink-0 items-center gap-2.5" aria-label="Resume Buddy by SkillBridge home">
      <BrandMark size={30} />
      <span className="flex items-baseline gap-2">
        <span className="whitespace-nowrap font-display text-lg font-bold tracking-tight">Resume Buddy</span>
        <span className="hidden whitespace-nowrap text-xs font-medium text-ink-muted sm:inline">by SkillBridge</span>
      </span>
    </Link>
  );
}

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 h-16 border-b border-border/80 bg-surface/85 backdrop-blur-md print:hidden">
      <a href="#main-content" className="sr-only rounded bg-surface p-2 focus:not-sr-only focus:absolute focus:z-10 focus:left-4 focus:top-4">Skip to content</a>
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <MarketingBrand />
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <ThemeSwitcher layoutId="marketing-theme-pill" />
          <Link href="/preview" prefetch={false} className="inline-flex min-h-9 items-center whitespace-nowrap rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold transition hover:border-accent/45 hover:text-accent dark:hover:text-purple-300 sm:px-3">
            <span className="sm:hidden">Templates</span>
            <span className="hidden sm:inline">Preview Templates</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

const footerLinks = [
  ["/privacy", "Privacy Policy"], ["/terms", "Terms of Service"], ["/contact", "Contact"], ["/help", "Help"], ["/about", "About"],
] as const;

export function MarketingFooter() {
  return (
    <footer className="border-t border-border/80 bg-surface/60 print:hidden">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6">
        <p className="font-display text-sm font-semibold">Resume Buddy <span className="font-sans text-xs font-normal text-ink-muted">by SkillBridge</span></p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-muted">
          {footerLinks.map(([href, name]) => (
            <Link key={href} href={href} className="inline-flex min-h-8 items-center hover:text-ink hover:underline" prefetch={false}>{name}</Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}

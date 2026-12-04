import Link from "next/link";
import { FileText } from "lucide-react";
import { MobileMenu } from "@/components/home/MobileMenu";
import { ThemeSelect } from "@/components/theme/ThemeSelect";

const NAVIGATION = [
  ["Resume Builder", "/#builder"],
  ["Templates", "/#templates"],
  ["AI Resume Tailoring", "/#tailoring"],
  ["How It Works", "/#how-it-works"],
] as const;

export const actionClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-700";
export const secondaryClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-accent";

export function MarketingBrand() {
  return (
    <Link href="/" className="inline-flex shrink-0 items-center gap-2.5" aria-label="Resume Buddy by SkillBridge home">
      <span className="grid size-9 place-items-center rounded-lg bg-accent text-white">
        <FileText aria-hidden="true" className="size-5" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-base font-bold tracking-tight">Resume Buddy</span>
        <span className="text-xs text-ink-muted">by SkillBridge</span>
      </span>
    </Link>
  );
}

export function MarketingHeader() {
  return (
    <header className="relative z-20 border-b border-border bg-surface print:hidden">
      <a href="#main-content" className="sr-only rounded bg-surface p-2 focus:not-sr-only focus:absolute focus:left-4 focus:top-4">Skip to content</a>
      <div className="mx-auto flex min-h-17 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
        <MarketingBrand />
        <nav aria-label="Primary" className="hidden items-center gap-5 text-sm font-medium text-ink-muted xl:flex">
          {NAVIGATION.map(([name, href]) => <Link prefetch={false} key={href} href={href} className="hover:text-ink">{name}</Link>)}
        </nav>
        <div className="hidden items-center gap-4 xl:flex">
          <ThemeSelect />
          <Link prefetch={false} href="/sign-in" className="text-sm font-semibold hover:underline">Sign In</Link>
          <Link prefetch={false} href="/create" className={actionClass}>Get Started</Link>
        </div>
        <div className="flex items-center gap-2 xl:hidden">
          <Link prefetch={false} href="/create" className={`${actionClass} max-[369px]:hidden`}>Get Started</Link>
          <MobileMenu links={NAVIGATION} />
        </div>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-surface print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-8 sm:px-8">
        <MarketingBrand />
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-3 text-sm text-ink-muted">
          {(["Privacy Policy", "Terms of Service", "Contact", "Help", "About"] as const).map((name, index) => (
            <Link key={name} href={["/privacy", "/terms", "/contact", "/help", "/about"][index]} className="hover:underline" prefetch={false}>{name}</Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}

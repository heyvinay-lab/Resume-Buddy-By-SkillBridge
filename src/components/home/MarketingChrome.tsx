import Link from "next/link";

export { MarketingHeader } from "@/components/navigation/MarketingHeader";

export const actionClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-ink shadow-sm shadow-primary/20 transition hover:bg-primary-hover active:scale-[0.98]";
export const secondaryClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:hover:border-emerald-400/45 dark:hover:text-emerald-300";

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

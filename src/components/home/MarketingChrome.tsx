import { HomeFooter } from "@/components/home/HomeFooter";

export { MarketingHeader } from "@/components/navigation/MarketingHeader";

export const actionClass =
  "inline-flex min-h-11 sm:min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-ink shadow-[var(--shadow-surface)] transition-colors duration-150 hover:bg-primary-hover active:scale-[0.98]";
export const secondaryClass =
  "inline-flex min-h-11 sm:min-h-10 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent/45 hover:text-accent dark:hover:border-emerald-400/45 dark:hover:text-emerald-300";

export function MarketingFooter() {
  return <HomeFooter />;
}

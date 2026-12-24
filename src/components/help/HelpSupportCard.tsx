import { ArrowRight, Mail } from "lucide-react";

export function HelpSupportCard({ supportHref }: { supportHref: string }) {
  return (
    <section
      aria-labelledby="help-support-heading"
      className="rounded-[18px] border border-border bg-surface p-5 shadow-2xs sm:px-6 sm:py-5 dark:border-white/[0.08]"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-canvas text-accent dark:border-white/[0.08] dark:bg-[#0F0F15] dark:text-emerald-300">
            <Mail aria-hidden="true" className="h-[18px] w-[18px]" />
          </div>
          <div>
            <h2
              id="help-support-heading"
              className="font-display text-base font-semibold text-ink"
            >
              Still need help?
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Can&apos;t find what you&apos;re looking for?
            </p>
          </div>
        </div>

        <a
          href={supportHref}
          className="group inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-4 text-xs font-semibold text-accent shadow-2xs transition-colors duration-150 hover:border-accent/45 hover:bg-canvas hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.98] sm:min-h-9 dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-emerald-300"
        >
          <span>Contact support</span>
          <ArrowRight
            aria-hidden="true"
            className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none"
          />
        </a>
      </div>
    </section>
  );
}

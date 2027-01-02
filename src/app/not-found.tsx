import Link from "next/link";
import { MarketingHeader } from "@/components/navigation/MarketingHeader";
import { HomeFooter } from "@/components/home/HomeFooter";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <MarketingHeader />
      <main id="main-content" className="mx-auto flex max-w-xl flex-col items-center px-6 py-24 text-center">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-accent dark:text-emerald-300">
          404 · Not Found
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Page or shared resume not found
        </h1>
        <p className="mt-3 text-sm leading-6 text-ink-muted">
          This URL may have moved, or the resume owner may have unpublished or revoked its share link.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-ink shadow-xs transition hover:bg-primary-hover"
          >
            Back to home
          </Link>
          <Link
            href="/preview"
            className="inline-flex min-h-10 items-center rounded-full border border-border bg-surface px-5 py-2 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:border-white/[0.1] dark:hover:text-emerald-300"
          >
            Preview sample A4
          </Link>
        </div>
      </main>
      <HomeFooter />
    </div>
  );
}

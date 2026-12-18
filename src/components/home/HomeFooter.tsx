import Link from "next/link";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";

const FOOTER_LINKS = [
  ["/preview", "Templates"],
  ["/about", "About"],
  ["/help", "Help"],
  ["/privacy", "Privacy Policy"],
  ["/terms", "Terms of Service"],
  ["/contact", "Contact"],
] as const;

export function HomeFooter() {
  return (
    <footer className="rb-home-divider border-t bg-surface/50 print:hidden dark:bg-[#0D0D12]">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 pt-10 pb-20 sm:flex-row sm:items-center sm:px-6 sm:pt-10 sm:pb-16 lg:px-8">
        <div className="space-y-1.5">
          <BrandIdentity href="/" size={30} bylineVisibility="always" className="min-h-11" />
          <p className="text-xs text-ink-muted">
            Private career vault, grounded AI tailoring, and A4 PDF studio.
          </p>
        </div>

        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-ink-muted"
        >
          {FOOTER_LINKS.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              prefetch={false}
              className="inline-flex min-h-11 items-center rounded-lg px-2.5 font-medium transition-colors duration-150 hover:text-ink hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}

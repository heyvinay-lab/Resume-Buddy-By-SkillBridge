import Link from "next/link";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";

const PRODUCT_LINKS = [
  ["/how-it-works", "How It Works"],
  ["/preview", "Templates & A4 Preview"],
  ["/resume-examples", "Resume Examples"],
  ["/guides", "Resume Guides"],
] as const;

const TRUST_LINKS = [
  ["/about", "About SkillBridge"],
  ["/help", "Help Center"],
  ["/privacy", "Privacy Policy"],
  ["/terms", "Terms of Service"],
  ["/contact", "Contact"],
] as const;

export function HomeFooter() {
  return (
    <footer className="rb-home-divider border-t bg-surface/60 print:hidden dark:bg-[#0D0D12]">
      <div className="mx-auto max-w-6xl px-4 pt-10 pb-20 sm:px-6 sm:pb-16 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-12">
          <div className="space-y-2 sm:col-span-5">
            <BrandIdentity href="/" size={24} bylineVisibility="always" className="min-h-11" />
            <p className="max-w-sm text-xs leading-relaxed text-ink-muted">
              A career-profile and document workspace under SkillBridge. Keep your background organized in one place, inspect every suggested resume edit, and export selectable-text A4 or US Letter PDFs.
            </p>
          </div>

          <nav
            aria-label="Product resources"
            className="space-y-2 sm:col-span-3"
          >
            <p className="text-xs font-semibold text-ink">Product &amp; Guides</p>
            <ul className="space-y-1 text-xs text-ink-muted">
              {PRODUCT_LINKS.map(([href, label]) => (
                <li key={href}>
                  <Link
                    href={href}
                    prefetch={false}
                    className="inline-flex min-h-11 items-center rounded py-1 font-medium transition-colors duration-150 hover:text-ink hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:min-h-9"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav
            aria-label="Company and policies"
            className="space-y-2 sm:col-span-4"
          >
            <p className="text-xs font-semibold text-ink">Trust &amp; Support</p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
              {TRUST_LINKS.map(([href, label]) => (
                <li key={href}>
                  <Link
                    href={href}
                    prefetch={false}
                    className="inline-flex min-h-11 items-center rounded py-1 font-medium transition-colors duration-150 hover:text-ink hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:min-h-9"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}

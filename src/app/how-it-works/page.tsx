import type { Metadata } from "next";
import { buildPublicMetadata } from "@/lib/seo/metadata";
import Link from "next/link";
import { MarketingFooter, MarketingHeader } from "@/components/home/MarketingChrome";
import { ContextualPageHeader } from "@/components/navigation/ContextualPageHeader";
import { JsonLd } from "@/components/seo/JsonLd";
import { EDITORIAL_LAST_MODIFIED } from "@/lib/config/site";
import {
  buildApplicationNode,
  buildBreadcrumbNode,
  buildOrganizationNode,
  buildWebPageNode,
  buildWebsiteNode,
} from "@/lib/seo/schema";

const HEADING = "How Resume Buddy Works";
const TITLE = "How It Works";
const DESCRIPTION =
  "Technical walkthrough of Resume Buddy's 12-section Career Profile, import parsing, evidence-checked tailoring, ATS vs Job Match, A4 export, and privacy.";

export const metadata: Metadata = buildPublicMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/how-it-works",
  type: "article",
});

const SYSTEM_STEPS = [
  {
    step: "1. Sign-in & data isolation",
    details:
      "Members authenticate with Google (including Google One Tap) or email and password via Firebase Authentication. App Router API handlers verify ID tokens and enforce per-user Firebase UID ownership against a server-only Supabase Postgres client with Row-Level Security blocking anonymous and direct table access.",
  },
  {
    step: "2. Reusable 12-section Career Profile",
    details:
      "Your Career Profile captures personal details, summary, links, education, work experience, projects, skills, certifications, achievements, languages, volunteering, and publications. Tailoring a draft for a specific role never mutates your underlying Career Profile or other resumes.",
  },
  {
    step: "3. Validated document imports",
    details:
      "Import accepts text-selectable PDF files, Word (.docx) files up to 4 MiB, or pasted resume text (at least 80 non-whitespace characters). Legacy .doc binaries and scanned image-only PDFs are rejected clearly. Structured fields are checked against the source text and shown for confirmation before saving.",
  },
  {
    step: "4. Grounded tailoring & side-by-side diffs",
    details:
      "Job Tailoring strips personal contact headers (name, email, phone, and profile links) before analyzing your profile alongside a pasted job description using Gemini with Groq fallback. Rewrites are filtered by grounding checks and returned as item-level diffs you can accept, edit, reject, or undo.",
  },
  {
    step: "5. Separated ATS Compatibility & Job Match checks",
    details:
      "ATS Compatibility measures 7 structural readability dimensions across formatting, margins, chronology, valid links, and selectable typography. Resume Quality adapts fairly for students without full-time experience. Job Match evaluates requirement overlap strictly when a job description is present and displays missing mandatory prerequisites honestly.",
  },
  {
    step: "6. Canonical Portfolio Classic A4 / US Letter & PDF verification",
    details:
      "Screen previews, shared web resumes, and print PDF exports all share the exact same Portfolio Classic renderer. Smart Auto Fit balances typography within readable bounds and flows long drafts cleanly onto Page 2+. Studio also offers a text-extraction PDF check (/api/validate-pdf) plus Word (.docx) download.",
  },
  {
    step: "7. Private links & complete account deletion",
    details:
      "New drafts remain private. Published share URLs use 32-character random tokens, default to noindex, allow fixed snapshot or live mode with per-field contact toggles, and can be rotated or revoked anytime. Account deletion clears database records, public links, local IndexedDB draft caches, and Firebase auth.",
  },
] as const;

export default function HowItWorksPage() {
  const schemaGraph = [
    buildOrganizationNode(),
    buildWebsiteNode(),
    buildApplicationNode(),
    buildWebPageNode({
      urlPath: "/how-it-works",
      name: HEADING,
      description: DESCRIPTION,
      dateModified: EDITORIAL_LAST_MODIFIED.howItWorks,
    }),
    buildBreadcrumbNode("/how-it-works", [
      { name: "Home", path: "/" },
      { name: TITLE, path: "/how-it-works" },
    ]),
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <JsonLd data={schemaGraph} />
      <MarketingHeader />

      <main id="main-content" className="mx-auto max-w-4xl px-4 py-10 sm:px-8 sm:py-14">
        <ContextualPageHeader
          title={HEADING}
          subtitle="How your career records, AI checks, document formatting, and sharing links actually operate under the hood."
          breadcrumbs={[{ label: "Home", href: "/" }, { label: TITLE }]}
        />

        <p className="mt-2 text-xs text-ink-muted">
          Updated:{" "}
          <time dateTime={EDITORIAL_LAST_MODIFIED.howItWorks}>
            {EDITORIAL_LAST_MODIFIED.howItWorks}
          </time>
        </p>

        <section className="mt-8 space-y-6" aria-label="Architecture walkthrough">
          {SYSTEM_STEPS.map((item) => (
            <article
              key={item.step}
              className="rounded-2xl border border-border bg-surface p-5 dark:border-white/[0.1]"
            >
              <h2 className="font-display text-lg font-bold text-ink">{item.step}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-[15px]">
                {item.details}
              </p>
            </article>
          ))}
        </section>

        <section className="mt-10 border-t border-border pt-7 dark:border-white/[0.08]">
          <h2 className="font-display text-xl font-bold text-ink">
            Next steps and related documentation
          </h2>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
            <Link
              href="/preview"
              prefetch={false}
              className="text-accent underline-offset-4 hover:underline dark:text-emerald-300"
            >
              Inspect the A4 template preview (/preview)
            </Link>
            <Link
              href="/resume-examples"
              prefetch={false}
              className="text-ink underline-offset-4 hover:underline"
            >
              Read worked synthetic examples (/resume-examples)
            </Link>
            <Link
              href="/guides/ats-friendly-resume"
              prefetch={false}
              className="text-ink underline-offset-4 hover:underline"
            >
              Guide: ATS-friendly resume engineering
            </Link>
            <Link
              href="/privacy"
              prefetch={false}
              className="text-ink underline-offset-4 hover:underline"
            >
              Privacy &amp; AI handling disclosures (/privacy)
            </Link>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}

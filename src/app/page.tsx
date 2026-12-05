import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileCheck2, FolderOpen, Link2, Printer, Sparkles } from "lucide-react";
import { LandingAccess } from "@/components/home/LandingAccess";
import { AuthAwareLink } from "@/components/home/AuthAwareLink";
import { actionClass, MarketingFooter, MarketingHeader } from "@/components/home/MarketingChrome";
import { ResumeThumbnail } from "@/components/resume/ResumeThumbnail";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/config/site";
import { SAMPLE_PORTFOLIO_RESUME } from "@/lib/sample-resume";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", siteName: "Resume Buddy by SkillBridge", description: SITE_DESCRIPTION },
};

const highlights = [
  { icon: FileCheck2, label: "Permanent career profile" },
  { icon: Printer, label: "Selectable A4 PDF" },
  { icon: Link2, label: "Private by default" },
];

const steps = [
  { icon: FolderOpen, title: "Build your profile", detail: "Start fresh, import a resume, or reuse your career history." },
  { icon: Sparkles, title: "Tailor for a role", detail: "Compare AI suggestions and save the edits you choose." },
  { icon: Link2, title: "Export or share", detail: "Save an A4 PDF or publish a version with your own link settings." },
];

const FAQs = [
  ["Do I need an account?", "Yes. Sign in with Google or email to save your career profile, import or tailor resumes, and access your work from any device."],
  ["Do I need a job description?", "Only for job-specific tailoring. You can write a resume yourself and export it as a PDF at any time."],
  ["What can I import?", "Use a text-selectable PDF, a Word DOCX up to 4 MiB, or paste your resume text. You can review the extracted content in the editor."],
  ["Will the templates work with an ATS?", "Classic ATS uses a single-column layout, standard section headings, and selectable text. Employers use different systems, so resume analysis is an estimate."],
  ["What happens to my resume and career profile?", "They stay private until you publish an individual resume. AI features send the information needed for your request to the configured AI provider. Manual creation and editing work without AI."],
];

export default function HomePage() {
  const structuredData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Resume Buddy by SkillBridge",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: SITE_DESCRIPTION,
    url: SITE_URL.href,
  }).replace(/</g, "\\u003c");

  return (
    <>
      <MarketingHeader />
      <main id="main-content" className="relative isolate overflow-x-clip">
        <div aria-hidden="true" className="pointer-events-none absolute top-0 left-1/2 -z-10 h-96 w-full max-w-4xl -translate-x-1/2 bg-[radial-gradient(ellipse_at_top,rgba(127,19,236,0.13),transparent_68%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(127,19,236,0.16),transparent_68%)]" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
        <div className="mx-auto grid max-w-6xl items-start gap-8 px-4 py-9 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-x-12 lg:gap-y-7 lg:py-14">
          <section id="features" className="workspace-enter min-w-0 space-y-4 lg:col-span-7 scroll-mt-20">
            <p className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-xs font-semibold text-accent dark:border-purple-400/25 dark:text-purple-300">
              <Sparkles aria-hidden="true" className="size-3.5" /> AI Resume Studio
            </p>
            <h1 className="font-display text-4xl leading-[1.08] font-bold tracking-tight sm:text-5xl">
              One permanent profile. <span className="text-accent dark:text-purple-400">Tailored resumes</span> for every role.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">Build a better resume from your experience. Review AI suggestions, export a selectable PDF, or share your resume with a link you control.</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <AuthAwareLink href="/create" className={actionClass}>Create My Resume <ArrowRight aria-hidden="true" className="size-4" /></AuthAwareLink>
              <Link href="/preview" prefetch={false} className="inline-flex min-h-10 items-center text-sm font-semibold text-ink-muted underline-offset-4 hover:text-ink hover:underline">
                View Templates
              </Link>
            </div>
            <ul className="flex flex-wrap gap-2 pt-1">
              {highlights.map(({ icon: Icon, label }) => (
                <li key={label} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/90 px-3 py-1 text-xs font-medium shadow-2xs">
                  <Icon aria-hidden="true" className="size-3.5 text-accent dark:text-purple-300" />{label}
                </li>
              ))}
            </ul>
          </section>

          <aside aria-label="Workspace access" className="workspace-enter min-w-0 lg:sticky lg:top-24 lg:col-span-5 lg:row-span-3">
            <LandingAccess />
          </aside>

          <section id="templates" className="workspace-enter min-w-0 overflow-hidden rounded-3xl border border-border bg-surface p-4 shadow-[0_14px_40px_-14px_rgba(20,20,19,0.12)] dark:shadow-[0_18px_48px_-14px_rgba(0,0,0,0.65)] sm:p-5 lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-2.5">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                <span aria-hidden="true" className="size-2 rounded-full bg-accent dark:bg-purple-400" />A4 Resume Preview
              </h2>
              <Link href="/preview" prefetch={false} className="inline-flex min-h-8 items-center gap-1.5 text-xs font-semibold text-accent hover:underline dark:text-purple-300">
                Browse 8 templates <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
              <div className="rounded-2xl border border-border bg-canvas/80 p-3.5">
                <p className="font-display text-sm font-semibold">Classic ATS</p>
                <p className="mt-1 text-xs leading-5 text-ink-muted">A single-column template with standard headings and selectable text.</p>
                <AuthAwareLink href="/create?mode=import" className="mt-2 inline-flex min-h-8 items-center gap-1.5 text-xs font-semibold text-accent hover:underline dark:text-purple-300">
                  Import an existing resume <ArrowRight aria-hidden="true" className="size-3.5" />
                </AuthAwareLink>
              </div>
              <div aria-hidden="true" className="studio-desk-bg h-32 min-w-0 overflow-hidden rounded-2xl border border-accent/20 px-5 pt-3 sm:h-35">
                <ResumeThumbnail templateId="classic-ats" spacingMode="standard" content={SAMPLE_PORTFOLIO_RESUME} />
              </div>
            </div>
          </section>

          <section id="how-it-works" aria-label="How it works" className="workspace-enter scroll-mt-20 grid gap-2.5 sm:grid-cols-3 lg:col-span-7">
            {steps.map(({ icon: Icon, title, detail }) => (
              <div key={title} className="rounded-2xl border border-border bg-surface/85 p-3.5 shadow-2xs">
                <h2 className="flex items-center gap-2 font-display text-xs font-bold"><Icon aria-hidden="true" className="size-3.5 shrink-0 text-accent dark:text-purple-300" />{title}</h2>
                <p className="mt-1.5 text-xs leading-5 text-ink-muted">{detail}</p>
              </div>
            ))}
          </section>
        </div>
        <section aria-labelledby="home-faq" className="mx-auto max-w-6xl px-4 pb-11 sm:px-6">
          <div className="grid gap-4 border-t border-border pt-5 lg:grid-cols-12">
            <h2 id="home-faq" className="font-display text-xl font-bold tracking-tight lg:col-span-5">Frequently asked questions</h2>
            <div className="divide-y divide-border lg:col-span-7">
              {FAQs.map(([question, answer]) => <details key={question}>
                <summary className="cursor-pointer rounded-md py-2.5 text-sm font-semibold">{question}</summary>
                <p className="max-w-xl pb-3 text-sm leading-6 text-ink-muted">{answer}</p>
              </details>)}
            </div>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </>
  );
}

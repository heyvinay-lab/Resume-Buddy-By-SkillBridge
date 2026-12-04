import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownToLine, ArrowRight, Briefcase, FileText, FolderOpen, Link2, LockKeyhole, Sparkles, Upload } from "lucide-react";
import { actionClass, MarketingFooter, MarketingHeader, secondaryClass } from "@/components/home/MarketingChrome";
import { ClassicAtsTemplate } from "@/components/templates/ClassicAtsTemplate";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/config/site";
import { SAMPLE_PORTFOLIO_RESUME } from "@/lib/sample-resume";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", siteName: "Resume Buddy by SkillBridge", description: SITE_DESCRIPTION },
};

const FAQs = [
  ["Can I start without an account?", "Yes. Continue as a guest to create, import, and edit a resume. Link Google or email later to keep access from other devices."],
  ["Do I need a job description?", "Only for job-specific tailoring. You can write a resume yourself and export it as a PDF at any time."],
  ["What can I import?", "Use a text-selectable PDF, a Word DOCX up to 4 MiB, or paste your resume text. You can review the extracted content in the editor."],
  ["Will the templates work with an ATS?", "Classic ATS uses a single-column layout, standard section headings, and selectable text. Employers use different systems, so resume analysis is an estimate."],
  ["What happens to my resume and career profile?", "They stay private until you publish an individual resume. AI features send the information needed for your request to the configured AI provider. Manual creation and editing work without AI."],
];

export default function HomePage() {
  const structuredData = JSON.stringify({
    "@context": "https://schema.org", "@type": "WebApplication", name: "Resume Buddy by SkillBridge",
    applicationCategory: "BusinessApplication", operatingSystem: "Web", description: SITE_DESCRIPTION, url: SITE_URL.href,
  }).replace(/</g, "\\u003c");

  return (
    <>
      <MarketingHeader />
      <main id="main-content">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
        <section id="builder" className="mx-auto grid max-w-7xl items-center gap-11 px-4 py-11 sm:px-8 sm:py-16 lg:grid-cols-[1fr_0.92fr] lg:gap-16 lg:py-21">
          <div>
            <h1 className="max-w-[19ch] text-[clamp(2.4rem,4.6vw,3.9rem)] font-bold leading-[1.04] tracking-[-0.065em]">
              Build a better resume. <span className="block text-violet-700 dark:text-violet-300">Unlock better opportunities.</span>
            </h1>
            <p className="mt-5 max-w-[39ch] text-base leading-7 text-ink-muted sm:text-lg">
              Create a professional resume, tailor it with AI, and share your career story with a single link.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/create" className={actionClass} prefetch={false}>Create My Resume <ArrowRight aria-hidden="true" className="size-4" /></Link>
              <Link href="/create?mode=import" className={secondaryClass} prefetch={false}><Upload aria-hidden="true" className="size-4" />Import Existing Resume</Link>
            </div>
            <Link href="/create?mode=blank&guest=1" prefetch={false} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-violet-700 underline-offset-4 hover:underline dark:text-violet-300">
              Continue as a guest
            </Link>
          </div>
          <figure className="min-w-0 overflow-hidden rounded-2xl border border-violet-200 bg-[#eee7fa] shadow-[0_26px_65px_-43px_#5b21b6] dark:border-violet-400/20 dark:bg-[#211632]">
            <figcaption className="flex items-center justify-between gap-2 border-b border-violet-200/80 px-4 py-3 text-sm font-semibold dark:border-violet-400/20">
              <span className="flex items-center gap-2"><FileText aria-hidden="true" className="size-4 text-violet-700 dark:text-violet-300" />Classic ATS example</span>
              <Link href="/preview" prefetch={false} className="inline-flex min-h-8 items-center gap-1.5 text-sm text-violet-800 hover:underline dark:text-violet-200">
                Open preview <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </figcaption>
            <div aria-hidden="true" className="marketing-example grid justify-center overflow-hidden px-4 pt-6 sm:pt-8">
              <ClassicAtsTemplate content={SAMPLE_PORTFOLIO_RESUME} spacingMode="standard" interactiveLinks={false} />
            </div>
          </figure>
        </section>

        <section id="templates" className="border-y border-border bg-surface py-14 sm:py-18">
          <div className="mx-auto max-w-7xl px-4 sm:px-8">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Resume templates</h2>
            <p className="mt-3 text-ink-muted">Preview the same resume in different layouts before choosing one.</p>
            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TEMPLATE_REGISTRY.filter((template) => template.implemented).map((template) => (
                <Link key={template.id} href={`/preview?template=${template.id}`} prefetch={false} className="group flex gap-4 rounded-xl border border-border px-4 py-5 hover:border-accent">
                  <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-accent-soft text-violet-700 dark:text-violet-300"><FileText aria-hidden="true" className="size-5" /></span>
                  <span className="flex-1"><span className="block font-semibold">{template.name}</span><span className="mt-1 block text-sm leading-6 text-ink-muted">{template.description}</span></span>
                  <ArrowRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-ink-muted group-hover:text-ink" />
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-14 sm:px-8 sm:py-18">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
          <ol className="mt-8 grid gap-7 sm:grid-cols-3">
            {[
              [FolderOpen, "Start with what you have", "Write a new resume, import an existing one, or reuse entries from your career profile."],
              [Briefcase, "Make it yours", "Update your experience, choose a template, and preview every edit. Tailor a separate version for a specific job."],
              [ArrowDownToLine, "Export when ready", "Save an A4 PDF with selectable text, ready to send or upload to an application."],
            ].map(([Icon, title, copy]) => {
              const StepIcon = Icon as typeof FileText;
              return <li key={String(title)} className="border-t border-border pt-5">
                <StepIcon aria-hidden="true" className="size-5 text-violet-700 dark:text-violet-300" />
                <h3 className="mt-3 text-lg font-semibold">{String(title)}</h3><p className="mt-2 max-w-[37ch] text-sm leading-6 text-ink-muted">{String(copy)}</p>
              </li>;
            })}
          </ol>
        </section>

        <div className="mx-auto grid max-w-7xl gap-4 px-4 pb-14 sm:grid-cols-2 sm:px-8 sm:pb-18 lg:grid-cols-3">
          <section id="tailoring" className="rounded-xl border border-border bg-surface p-6 sm:p-8">
            <Sparkles aria-hidden="true" className="size-5 text-violet-700 dark:text-violet-300" />
            <h2 className="mt-3 text-2xl font-bold tracking-tight">Tailor for a specific role</h2>
            <p className="mt-3 max-w-[50ch] text-sm leading-6 text-ink-muted">Paste a job description to review relevant experience, keywords, and suggested edits. Choose which changes go into that resume.</p>
            <Link href="/create?mode=tailor" prefetch={false} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-violet-700 hover:underline dark:text-violet-300">Tailor for a job <ArrowRight aria-hidden="true" className="size-4" /></Link>
          </section>
          <section className="rounded-xl border border-border bg-surface p-6 sm:p-8">
            <Link2 aria-hidden="true" className="size-5 text-violet-700 dark:text-violet-300" />
            <h2 className="mt-3 text-2xl font-bold tracking-tight">Share a recruiter-ready link</h2>
            <p className="mt-3 text-sm leading-6 text-ink-muted">Publish a chosen version, control which contact details appear, and revoke the link from your workspace.</p>
            <Link href="/help" prefetch={false} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-violet-700 hover:underline dark:text-violet-300">How sharing works <ArrowRight aria-hidden="true" className="size-4" /></Link>
          </section>
          <section className="rounded-xl border border-border bg-surface p-6 sm:p-8">
            <LockKeyhole aria-hidden="true" className="size-5 text-violet-700 dark:text-violet-300" />
            <h2 className="mt-3 text-2xl font-bold tracking-tight">Keep a private career profile</h2>
            <p className="mt-3 max-w-[50ch] text-sm leading-6 text-ink-muted">Save experience, projects, and education in one place. Reuse your history across independent resumes while keeping the original profile intact.</p>
            <Link href="/privacy" prefetch={false} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-violet-700 hover:underline dark:text-violet-300">Privacy policy <ArrowRight aria-hidden="true" className="size-4" /></Link>
          </section>
        </div>

        <section className="border-y border-border bg-surface px-4 py-14 sm:px-8 sm:py-18">
          <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[1fr_1.5fr]">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Frequently asked questions</h2>
            <div className="divide-y divide-border border-y border-border">
              {FAQs.map(([question, answer]) => <details key={question} className="group">
                <summary className="cursor-pointer py-4 font-semibold">{question}</summary>
                <p className="max-w-[62ch] pb-4 text-sm leading-6 text-ink-muted">{answer}</p>
              </details>)}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-8 sm:py-18">
          <div className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-accent-soft p-7 sm:px-10 sm:py-9">
            <h2 className="text-3xl font-bold tracking-tight">Ready to create your resume?</h2>
            <Link href="/create" prefetch={false} className={actionClass}>Get Started <ArrowRight aria-hidden="true" className="size-4" /></Link>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarketingFooter, MarketingHeader } from "@/components/home/MarketingChrome";
import { ContextualPageHeader } from "@/components/navigation/ContextualPageHeader";

const PAGES = {
  about: {
    title: "About Resume Buddy",
    intro: "Resume Buddy by SkillBridge helps you organize your career information and build a resume for your next opportunity.",
    sections: [
      ["Build a reusable career profile", "Record work, education, projects, credentials, and skills once. Use those entries as a starting point for independent resumes."],
      ["Choose how you work", "Start from scratch, import a document, or tailor a version to a job. Review the result and choose what goes into your resume."],
    ],
  },
  help: {
    title: "Help",
    intro: "Get help with creating, exporting, and sharing your resume.",
    sections: [
      ["Import a resume", "Use a Word DOCX, a PDF with selectable text, or paste plain text. Check the imported entries and make corrections in the editor."],
      ["Save a PDF", "Select Save as PDF and choose Save as PDF in your browser print dialog. Keep the paper size set to A4."],
      ["Sync across devices", "Sign in with Google or email to keep access to your saved career profile and resumes from any device. Use Account Settings to delete your workspace."],
      ["Manage a public link", "Open Share on the resume to update visible contact fields, replace the published version, or revoke the link."],
    ],
  },
  contact: {
    title: "Contact",
    intro: "Contact Resume Buddy support for help with your workspace or a privacy request.",
    sections: [],
  },
  privacy: {
    title: "Privacy Policy",
    intro: "This policy describes the information Resume Buddy uses to provide the service.",
    sections: [
      ["Information you provide", "Our authentication provider manages sign-in and assigns a secure account identifier. Resume Buddy stores the career profile, resumes, publication settings, and job descriptions you save in your workspace."],
      ["AI requests", "When you use resume import or AI writing assistance, the request sends the relevant extracted text or career and job information to our AI processing partners."],
      ["Public resumes", "Your resumes start private. Publishing makes the selected version and visible contact fields available to people with the link. Search engine indexing is off by default. Unpublishing or revoking a link stops access through Resume Buddy."],
      ["Security and deletion", "The service uses limited rate-control records to prevent abuse. You can revoke individual links, delete resumes, or delete your workspace in Account Settings. Minimal account deletion records help finish sign-in cleanup and prevent retired sessions from recreating data."],
    ],
  },
  terms: {
    title: "Terms of Service",
    intro: "These terms describe how you can use Resume Buddy.",
    sections: [
      ["Your content", "Use information and documents you have permission to share or submit. Review imported and AI-assisted content before sending or publishing a resume."],
      ["Career and ATS estimates", "Resume analysis estimates coverage and formatting based on the content and job description you provide. Hiring decisions and applicant tracking results depend on the employer."],
      ["Publishing and acceptable use", "Use resume links to share your own material or material you are authorized to share. Respect the privacy and rights of others and avoid interfering with the service."],
      ["Account settings", "Use Account Settings to delete your account and related workspace data. Use Share to manage individual public links."],
    ],
  },
} as const;

type PageKey = keyof typeof PAGES;
type Props = { params: Promise<{ info: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(PAGES).map((info) => ({ info }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { info } = await params;
  if (!Object.hasOwn(PAGES, info)) return {};
  const page = PAGES[info as PageKey];
  return { title: page.title, description: page.intro, alternates: { canonical: `/${info}` } };
}

export default async function Page({ params }: Props) {
  const { info } = await params;
  if (!Object.hasOwn(PAGES, info)) notFound();
  const page = PAGES[info as PageKey];
  const support = process.env.SUPPORT_EMAIL?.trim();
  const email = support && /^[^\s@<>"?&]+@[^\s@<>"?&]+\.[^\s@<>"?&]+$/.test(support) ? support : undefined;

  return <>
    <MarketingHeader />
    <main id="main-content" className="workspace-enter mx-auto min-h-[65vh] max-w-3xl px-4 py-10 sm:px-8 sm:py-14">
      <ContextualPageHeader
        title={page.title}
        subtitle={page.intro}
        breadcrumbs={[{ label: "Home", href: "/" }, { label: page.title }]}
      />
      {page.sections.map(([title, detail]) => <section className="mt-7 border-t border-border pt-5" key={title}>
        <h2 className="font-display text-xl font-bold">{title}</h2><p className="mt-2 leading-7 text-ink-muted">{detail}</p>
      </section>)}
      {info === "contact" && (email
        ? <a className="mt-5 inline-block font-semibold text-violet-700 underline dark:text-violet-300" href={`mailto:${email}`}>{email}</a>
        : <p className="mt-5 text-ink-muted">The support inbox is unavailable in this environment. Visit <Link className="underline" href="/help">Help</Link> for self-service guidance.</p>)}
      {(info === "privacy" || info === "terms") && <Link href="/contact" className="mt-6 inline-block font-semibold underline">Contact support</Link>}
    </main>
    <MarketingFooter />
  </>;
}

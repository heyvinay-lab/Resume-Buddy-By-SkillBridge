import type { Metadata } from "next";
import { buildPublicMetadata } from "@/lib/seo/metadata";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarketingFooter, MarketingHeader } from "@/components/home/MarketingChrome";
import { ContextualPageHeader } from "@/components/navigation/ContextualPageHeader";
import { JsonLd } from "@/components/seo/JsonLd";
import { EDITORIAL_LAST_MODIFIED, getSupportEmail } from "@/lib/config/site";
import { PRODUCT_CAPABILITY_MATRIX } from "@/lib/content/public-facts";
import {
  buildApplicationNode,
  buildBreadcrumbNode,
  buildOrganizationNode,
  buildWebPageNode,
  buildWebsiteNode,
} from "@/lib/seo/schema";

interface InfoSection {
  readonly heading: string;
  readonly paragraphs: readonly string[];
  readonly list?: readonly string[];
}

interface InfoPageSpec {
  readonly title: string;
  readonly seoTitle?: string;
  readonly description: string;
  readonly updatedAt: string;
  readonly notice?: string;
  readonly sections: readonly InfoSection[];
}

const INFO_PAGES: Record<"about" | "privacy" | "terms" | "contact", InfoPageSpec> = {
  about: {
    title: "About Resume Buddy",
    seoTitle: "About SkillBridge",
    description:
      "What Resume Buddy is, how it connects to SkillBridge, who it serves, and why the workspace separates your permanent Career Profile from tailored resumes.",
    updatedAt: EDITORIAL_LAST_MODIFIED.about,
    sections: [
      {
        heading: "What Resume Buddy is and its relationship to SkillBridge",
        paragraphs: [
          "Resume Buddy is a career documentation and resume studio created under SkillBridge. It replaces the error-prone cycle of copying and overwriting a single word-processor resume every time you apply for a new internship or job.",
          "Your background lives once inside a structured 12-section Career Profile. Whenever you target a new posting, start a blank draft, or import an older PDF or Word document, each resume stays an independent snapshot so role-specific edits never overwrite your original record.",
        ],
      },
      {
        heading: "Who it is designed for",
        paragraphs: [
          "The editor, onboarding flow, and scoring rules are designed around people whose work does not fit rigid full-time corporate templates: college students, fresh graduates applying for internships, career switchers reframing earlier experience, and experienced developers maintaining separate specialized drafts.",
        ],
        list: [
          "Students without paid work history can hide Work Experience cleanly and lead with documented academic or personal projects.",
          "Multi-role applicants can keep separate drafts tailored toward backend engineering, product operations, or general placements from the same Career Profile.",
          "Applicants checking document formatting can inspect exported text extraction and reading order before uploading anywhere.",
        ],
      },
      {
        heading: "How we handle AI suggestions truthfully",
        paragraphs: [
          "Generic AI writers generate plausible-sounding bullets detached from what a candidate actually built. Resume Buddy constrains every AI operation with source grounding and server-side schema verification.",
          "When tailoring for a job posting or running Studio AI Edits, proposed changes appear side by side with clear rationales so you accept, edit, reject, or undo every item. Missing mandatory job requirements are surfaced as transparent warnings rather than filled in with invented claims.",
        ],
      },
      {
        heading: "Privacy boundaries and ongoing engineering focus",
        paragraphs: [
          "Your Career Profile and resume drafts stay private unless you explicitly publish a share link. Shared pages default to noindex, allow toggling individual contact fields, and can be rotated or revoked immediately.",
          "Current product priorities focus on parser reliability across real student resumes, A4 and US Letter pagination stability across web and browser PDF print dialogs, and unambiguous ATS vs Job Match explanations.",
        ],
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    description:
      "How Resume Buddy collects, stores, sends to AI providers, shares via owner-controlled links, and deletes your career profile and resume data.",
    updatedAt: EDITORIAL_LAST_MODIFIED.privacy,
    notice:
      "Product-verified data-handling documentation. Final legal compliance terminology remains subject to SkillBridge counsel review prior to formal commercial rollout.",
    sections: [
      {
        heading: "1. Authentication and workspace data stored",
        paragraphs: [
          "Sign-in uses Firebase Authentication (Google sign-in, Google One Tap, or email and password) and issues verified account ID tokens validated by App Router API routes before reading or writing data.",
          "Resume Buddy stores your saved Career Profile sections (contact fields, summary, links, experience, projects, education, skills, certifications, achievements, languages, volunteering, and publications), resume drafts, optional pasted job descriptions, and sharing preferences inside our server-side PostgreSQL database (Supabase) scoped strictly by your Firebase UID.",
        ],
      },
      {
        heading: "2. What is sent to AI providers (and what is omitted)",
        paragraphs: [
          "Public pages—including the homepage tailoring walkthrough, sample template preview, guides, worked examples, and help pages—make zero AI provider requests. AI features run only when an authenticated user triggers import structuring, onboarding assistance, Studio bullet review, or job tailoring via Google Gemini with Groq fallback.",
        ],
        list: [
          "Tailoring (/api/tailor) and Job Analysis: Strips your contact block (full name, email, phone, and profile URLs) before sending profile items and target job text.",
          "Studio AI Edits (/api/resumes/[id]/assist): Sends only visible summary text and bullet points (plus job text when goal is set to tailor), omitting contact headers.",
          "Guided Onboarding Assist (/api/onboarding/assist): Strips contact PII before suggesting starter summary or project phrasing from verified skills.",
          "Full-Resume Import (/api/ingest-resume): Intentionally sends extracted PDF, DOCX (up to 4 MiB), or pasted resume text as submitted so the parser can extract both your contact fields and structured career sections for review before saving.",
        ],
      },
      {
        heading: "3. Local browser draft storage and sign-out cleanup",
        paragraphs: [
          "While editing inside Resume Studio, unsaved edits are cached temporarily in your browser IndexedDB store (rb_workspace_drafts_v1) keyed by your UID and resume ID so temporary network drops do not erase typing. Signing out or switching accounts clears in-memory query caches, IndexedDB local draft stores, onboarding drafts, and return-path session keys.",
        ],
      },
      {
        heading: "4. Public resume links and default noindex protection",
        paragraphs: [
          "Every draft begins private. Publishing creates a 32-character random link token and defaults search engine indexing to off (robots noindex, nofollow) unless you explicitly enable public indexing.",
          "Default public views expose the resume sections and display name while letting you toggle email, phone, location, social links, and PDF download independently. Note that contact details typed manually inside free-text summary or experience bullets remain visible in rendered resume text.",
        ],
      },
      {
        heading: "5. Revocation, rate controls, and account deletion",
        paragraphs: [
          "Abuse prevention uses server-side request quota checks tied to UID or HMAC-hashed public IP headers without exposing third-party telemetry to public viewers.",
          "You can rotate tokens, revoke individual share links, delete individual resumes, or permanently delete your entire workspace from Account Settings (which cascades through Career Profile rows, resumes, publications, and authentication credentials).",
        ],
      },
    ],
  },
  terms: {
    title: "Terms of Service",
    description:
      "Rules covering user content responsibility, truthfulness of AI-assisted edits, ATS/Job Match limitations, public sharing, and account deletion on Resume Buddy.",
    updatedAt: EDITORIAL_LAST_MODIFIED.terms,
    notice:
      "Product-verified terms overview. Final jurisdictional clauses remain subject to legal review by SkillBridge owners.",
    sections: [
      {
        heading: "1. Your responsibility for accuracy and permissions",
        paragraphs: [
          "You retain responsibility for all documents you import, statements you edit, links you attach, and resumes you send or publish. Review imported text and every AI-proposed rewrite before relying on it for job applications, academic submissions, or public sharing.",
        ],
      },
      {
        heading: "2. AI assistance and advisory ATS estimates",
        paragraphs: [
          "Resume Buddy does not guarantee job interviews, hiring outcomes, or employer ATS acceptance. ATS Compatibility evaluates technical readability and formatting structure in our renderer, while Job Match compares visible draft text against a pasted job description as an informational estimate.",
        ],
      },
      {
        heading: "3. Public sharing and acceptable use",
        paragraphs: [
          "Use public resume links only for resumes you own and are authorized to publish. Do not automate scraping, bypass per-user API quotas, probe private endpoints, or upload abusive, malicious, or unauthorized personal information.",
        ],
      },
      {
        heading: "4. Account control and termination",
        paragraphs: [
          "You may stop using Resume Buddy, revoke active shared URLs, or permanently delete your account and associated Supabase workspace data at any time through Account Settings or by contacting support.",
        ],
      },
    ],
  },
  contact: {
    title: "Contact SkillBridge Support",
    description:
      "How to reach Resume Buddy support for workspace assistance, privacy questions, link revocation issues, or data deletion requests.",
    updatedAt: EDITORIAL_LAST_MODIFIED.contact,
    sections: [
      {
        heading: "Self-service account and link controls",
        paragraphs: [
          "Most privacy and account actions can be completed immediately without waiting on support: use the Share dialog inside Resume Studio to rotate or revoke any public link, and open Account Settings to delete your workspace permanently.",
        ],
      },
      {
        heading: "Troubleshooting and documentation",
        paragraphs: [
          "Check the Help Center for import format limits (PDF, DOCX up to 4 MiB, or plain text), print-to-PDF dialog margins, and Career Profile isolation questions, or inspect How It Works for AI and data-flow documentation.",
        ],
      },
    ],
  },
};

type PageKey = keyof typeof INFO_PAGES;
type Props = { params: Promise<{ info: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(INFO_PAGES).map((info) => ({ info }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { info } = await params;
  if (!Object.hasOwn(INFO_PAGES, info)) return {};
  const page = INFO_PAGES[info as PageKey];
  return buildPublicMetadata({
    title: page.seoTitle ?? page.title,
    description: page.description,
    path: `/${info}`,
  });
}

export default async function MarketingInfoPage({ params }: Props) {
  const { info } = await params;
  if (!Object.hasOwn(INFO_PAGES, info)) notFound();
  const key = info as PageKey;
  const page = INFO_PAGES[key];
  const email = getSupportEmail();

  const schemaGraph = [
    buildOrganizationNode(),
    buildWebsiteNode(),
    ...(key === "about" ? [buildApplicationNode()] : []),
    buildWebPageNode({
      urlPath: `/${key}`,
      type: key === "about" ? "AboutPage" : key === "contact" ? "ContactPage" : "WebPage",
      name: page.title,
      description: page.description,
      dateModified: page.updatedAt,
    }),
    buildBreadcrumbNode(`/${key}`, [
      { name: "Home", path: "/" },
      { name: page.title, path: `/${key}` },
    ]),
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <JsonLd data={schemaGraph} />
      <MarketingHeader />

      <main
        id="main-content"
        className="workspace-enter mx-auto min-h-[65vh] max-w-4xl px-4 py-10 sm:px-8 sm:py-14"
      >
        <ContextualPageHeader
          title={page.title}
          subtitle={page.description}
          breadcrumbs={[{ label: "Home", href: "/" }, { label: page.title }]}
        />

        <p className="mt-2 text-xs text-ink-muted">
          Last reviewed:{" "}
          <time dateTime={page.updatedAt}>{page.updatedAt}</time>
        </p>

        {"notice" in page && page.notice ? (
          <p
            role="note"
            className="mt-4 rounded-xl border border-border bg-surface px-4 py-3 text-xs leading-relaxed text-ink-muted dark:border-white/[0.1]"
          >
            {page.notice}
          </p>
        ) : null}

        <div className="mt-8 space-y-8">
          {page.sections.map((section) => (
            <section
              key={section.heading}
              className="border-t border-border pt-6 dark:border-white/[0.08]"
            >
              <h2 className="font-display text-xl font-bold text-ink">
                {section.heading}
              </h2>
              <div className="mt-3 space-y-3 text-sm leading-7 text-ink-muted sm:text-[15px]">
                {section.paragraphs.map((para) => (
                  <p key={para}>{para}</p>
                ))}
              </div>
              {section.list ? (
                <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-ink-muted">
                  {section.list.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>

        {key === "about" ? (
          <section className="mt-10 border-t border-border pt-6 dark:border-white/[0.08]">
            <h2 className="font-display text-xl font-bold text-ink">
              Verified product capabilities and boundaries
            </h2>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-surface dark:border-white/[0.1]">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-canvas/60 font-semibold text-ink dark:border-white/[0.08]">
                    <th scope="col" className="px-4 py-3">
                      Capability
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Current Implementation
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Honest Boundary
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80 dark:divide-white/[0.08]">
                  {PRODUCT_CAPABILITY_MATRIX.map((row) => (
                    <tr key={row.capability} className="align-top">
                      <th scope="row" className="px-4 py-3 font-semibold text-ink">
                        {row.capability}
                      </th>
                      <td className="px-4 py-3 leading-relaxed text-ink-muted">
                        {row.implementedBehavior}
                      </td>
                      <td className="px-4 py-3 leading-relaxed text-ink-muted">
                        {row.boundary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex flex-wrap gap-4 text-sm font-semibold">
              <Link
                href="/how-it-works"
                prefetch={false}
                className="text-accent underline-offset-4 hover:underline dark:text-emerald-300"
              >
                Inspect full product architecture (/how-it-works)
              </Link>
              <Link
                href="/resume-examples"
                prefetch={false}
                className="text-ink underline-offset-4 hover:underline"
              >
                Explore synthetic resume scenarios (/resume-examples)
              </Link>
              <Link
                href="/guides"
                prefetch={false}
                className="text-ink underline-offset-4 hover:underline"
              >
                Read writing guides (/guides)
              </Link>
            </div>
          </section>
        ) : null}

        {key === "contact" ? (
          <section className="mt-8 rounded-2xl border border-border bg-surface p-5 dark:border-white/[0.1]">
            <h2 className="font-display text-lg font-bold text-ink">
              Support channel
            </h2>
            {email ? (
              <div className="mt-2 space-y-2 text-sm text-ink-muted">
                <p>Email inquiries, privacy questions, and deletion assistance:</p>
                <address className="not-italic">
                  <a
                    className="inline-block font-semibold text-accent underline underline-offset-4 dark:text-emerald-300"
                    href={`mailto:${email}`}
                  >
                    {email}
                  </a>
                </address>
              </div>
            ) : (
              <p className="mt-2 text-sm leading-6 text-ink-muted">
                A dedicated support email address is not configured in this environment. For account help or troubleshooting, consult the{" "}
                <Link className="font-semibold text-ink underline" href="/help">
                  Help Center
                </Link>{" "}
                or manage account deletion directly in{" "}
                <Link className="font-semibold text-ink underline" href="/settings">
                  Account Settings
                </Link>
                .
              </p>
            )}
          </section>
        ) : null}

        {key === "privacy" || key === "terms" ? (
          <div className="mt-8 flex flex-wrap gap-5 border-t border-border pt-6 text-sm font-semibold dark:border-white/[0.08]">
            <Link href="/contact" className="text-accent underline-offset-4 hover:underline dark:text-emerald-300">
              Contact support regarding policies
            </Link>
            <Link href="/about" className="text-ink underline-offset-4 hover:underline">
              Read About Resume Buddy
            </Link>
            <Link href="/how-it-works" className="text-ink underline-offset-4 hover:underline">
              See how AI &amp; data flows work
            </Link>
          </div>
        ) : null}
      </main>

      <MarketingFooter />
    </div>
  );
}

import type { HelpCategory } from "@/components/help/help-types";
export type {
  HelpActionLink,
  HelpCategory,
  HelpFaqItem,
  HelpIconName,
  HelpTextSegment,
} from "@/components/help/help-types";
export {
  buildSearchTermGroups,
  collectHighlightTerms,
  countHelpMatches,
  filterHelpCategories,
  splitHighlightSegments,
} from "@/components/help/help-search";

export const HELP_CATEGORIES: readonly HelpCategory[] = [
  {
    id: "getting-started",
    title: "Getting Started",
    navLabel: "Getting Started",
    icon: "rocket",
    items: [
      {
        id: "create-resume",
        question: "How do I create a resume?",
        answer:
          "Use New Resume in the navigation bar to start a draft from your saved Career Profile, import an existing document, or tailor a resume for a job.",
        steps: [
          "Click New Resume in the header or on My Resumes.",
          "Select Start from scratch, Import an existing resume, or Tailor for a specific job.",
          "Edit your sections in the live studio—changes save automatically.",
        ],
        action: { label: "Create a Resume", href: "/create" },
        keywords: ["new", "start", "blank", "scratch", "build"],
      },
      {
        id: "import-resume",
        question: "How do I import an existing resume?",
        answer:
          "Import pulls your existing details into editable sections when creating a resume or inside your Career Profile. Review extracted items before saving.",
        steps: [
          "Open Create Resume (/create?mode=import) or click Import Resume in Career Profile.",
          "Upload a file or switch to Paste Text and provide your resume text.",
          "Check extracted contact info and entries, then save directly to your workspace.",
        ],
        action: { label: "Create a Resume", href: "/create?mode=import" },
        keywords: ["upload", "parse", "extract", "paste"],
      },
      {
        id: "supported-formats",
        question: "Which file formats can I import?",
        answer:
          "You can upload a Word document (.docx), a text-selectable PDF (.pdf) up to 4 MiB, or paste plain resume text (at least 80 non-whitespace characters). Legacy .doc files and scanned image-only PDFs are not supported.",
        keywords: ["docx", "pdf", "doc", "ocr", "file size", "4mb", "limit"],
      },
      {
        id: "career-profile",
        question: "How do I use my Career Profile?",
        answer:
          "Your Career Profile stores reusable career details across 12 sections—including Personal Information, Summary, Links, Education, Experience, Projects, Skills, Certifications, Achievements, Languages, Volunteering, and Publications.",
        action: { label: "Open Career Profile", href: "/profile" },
        keywords: ["master bank", "profile", "reusable", "entries", "base"],
      },
      {
        id: "choose-template",
        question: "How do I choose a template?",
        answer:
          "Resume Buddy currently uses the Portfolio Classic A4 two-column layout across the editor and exports. You can adjust paper size, fitting mode, typeface, and accent color in Templates before starting.",
        steps: [
          "Open Templates.",
          "Preview the Portfolio Classic A4 layout with your preferred Fit mode, Paper size, and Grayscale check.",
          "Select Use this template to open a draft with those settings applied.",
        ],
        action: { label: "Browse Templates", href: "/preview" },
        keywords: ["template", "layout", "portfolio", "preset", "color", "font"],
      },
      {
        id: "multiple-resumes",
        question: "Can I create multiple resumes?",
        answer:
          "Yes. You can keep base and role-specific resumes on My Resumes. Each resume has its own title, layout settings, and edits so changing one never alters another.",
        action: { label: "View My Resumes", href: "/dashboard" },
        keywords: ["versions", "copies", "tailored", "manage", "drafts"],
      },
      {
        id: "without-signing-in",
        question: "Can I use Resume Buddy without signing in?",
        answer:
          "You can browse the home page, Templates preview, Help Center, and public shared resume links without an account. Creating, saving, tailoring, or exporting your own resumes requires signing in with Google or an email and password.",
        keywords: ["guest", "anonymous", "login", "sign in", "account required"],
      },
    ],
  },
  {
    id: "resume-builder",
    title: "Resume Builder",
    navLabel: "Resume Builder",
    icon: "sliders",
    items: [
      {
        id: "auto-fit",
        question: "How does Auto Fit work?",
        answer:
          "In the editor Design tab, Smart Auto Fit measures the rendered document after fonts load and adjusts body size, line height, margins, and section gaps so content fills the page naturally without distorting or dropping text.",
        keywords: ["automatic fitting", "autofit", "spacing", "fit", "one page", "design"],
      },
      {
        id: "fit-modes",
        question: "What is the difference between Auto Fit, Compact, and Manual?",
        answer:
          "Smart Auto Fit balances readability and page utilization automatically. Compact Fit tightens typography and gaps within readable bounds to minimize page count. Manual unlocks individual controls for font, spacing, margins, and accent color.",
        keywords: ["compact fit", "manual", "reset", "sliders", "typography"],
      },
      {
        id: "tailor-resume",
        question: "How do I tailor a resume for a job?",
        answer:
          "Select Tailor for a New Job (or open /tailor), pick your Career Profile or an existing resume as the source, and paste the target job description. Inside the editor, review proposed changes in AI Edits and keyword coverage in ATS.",
        action: { label: "Create a Resume", href: "/tailor" },
        keywords: ["ai", "job description", "keywords", "match", "tailoring"],
      },
      {
        id: "tailoring-career-profile",
        question: "Will tailoring change my Career Profile?",
        answer:
          "No. Tailored resumes are saved as independent drafts on My Resumes. Editing sections, bullets, or design settings inside a tailored draft leaves your Career Profile untouched.",
        keywords: ["independent", "overwrite", "master bank", "safe"],
      },
      {
        id: "edit-sections",
        question: "How do I add or remove sections?",
        answer:
          "Open the Edit tab on the left panel of the editor. Toggle any section visibility switch on or off, drag sections to reorder them, or click Add custom section at the bottom to create a new section.",
        keywords: ["reorder", "hide", "visibility", "custom section", "social link"],
      },
      {
        id: "edit-education-experience",
        question: "How do I edit my education and experience?",
        answer:
          "To update a single resume, expand Work experience or Education in the editor Edit tab. To update details saved for future resumes, edit them inside your Career Profile.",
        action: { label: "Open Career Profile", href: "/profile" },
        keywords: ["work", "experience", "education", "degree", "bullets", "dates"],
      },
      {
        id: "autosave",
        question: "How does autosave work?",
        answer:
          "Edits save locally in your browser right away and sync to the cloud shortly after you pause typing. Built-in revision checks warn before overwriting changes from another tab, and Undo and Redo let you step through recent changes.",
        keywords: ["save", "undo", "redo", "cloud", "offline", "revision"],
      },
      {
        id: "duplicate-resume",
        question: "How do I duplicate a resume?",
        answer:
          "On My Resumes, click the ... (More actions) menu on any card and choose Duplicate. Inside an open resume, click ... (More editor actions) in the top-right bar and select Duplicate resume.",
        action: { label: "View My Resumes", href: "/dashboard" },
        keywords: ["copy", "clone", "fork", "duplicate"],
      },
      {
        id: "ats-score",
        question: "What does the ATS score mean?",
        answer:
          "The 0–100 score in the ATS tab is an advisory estimate based on section completeness, readable formatting, bullet clarity, and job description keyword overlap. Employer applicant tracking systems vary and this score is not a hiring guarantee.",
        keywords: ["ats", "compatibility", "score", "keywords", "match"],
      },
      {
        id: "exceeding-one-page",
        question: "Why is my resume exceeding one page?",
        answer:
          "Your content currently exceeds the height of Page 1 for the selected paper size and font pairing. Open the Design tab to check the overflow readout, click Fit to 1 Page, switch to Compact Fit, shorten long bullets, or hide optional sections.",
        keywords: ["overflow", "page 2", "fit to 1 page", "too long", "trim"],
      },
    ],
  },
  {
    id: "download-export",
    title: "Download & Export",
    navLabel: "Export",
    icon: "download",
    items: [
      {
        id: "download-pdf",
        question: "How do I download a PDF?",
        answer:
          "Click Save as PDF in the editor toolbar (or the printer icon on any card in My Resumes), then choose Save as PDF as the destination in your browser print dialog. Exported PDFs preserve selectable text and clickable hyperlinks.",
        keywords: ["print", "export", "pdf", "selectable"],
      },
      {
        id: "download-docx",
        question: "How do I download a DOCX?",
        answer:
          "In the resume editor, open the ... (More editor actions) menu in the top-right bar and choose Download Word (.docx), or open Download -> Word (.docx) on Templates. Headings, bullet points, dates, and hyperlinks remain editable.",
        keywords: ["word", "doc", "docx", "export"],
      },
      {
        id: "paper-size",
        question: "How do I select A4 or US Letter?",
        answer:
          "In the editor Design tab or on Templates under Paper size, switch between A4 (210 x 297 mm) and Letter (8.5 x 11 in). Select the matching paper size inside your browser print dialog before saving.",
        action: { label: "Browse Templates", href: "/preview" },
        keywords: ["a4", "letter", "dimensions", "mm", "in"],
      },
      {
        id: "page-breaks",
        question: "How do I prevent unwanted page breaks?",
        answer:
          "Enable Smart Auto Fit or click Fit to 1 Page in the Design tab, ensure Paper size matches your browser print setting, and turn off browser headers and footers in More settings during print export.",
        keywords: ["break", "split", "pagination", "margin", "overflow"],
      },
      {
        id: "pdf-looks-different",
        question: "Why does my exported PDF look different?",
        answer:
          "Browser print settings such as mismatched paper size (A4 vs Letter), custom print scaling, or extra print margins can shift layout spacing. Set Scale to Default (100%) and upload your PDF under the editor ATS tab (Verify exported PDF) to inspect extracted text.",
        keywords: ["mismatch", "scaling", "margins", "verify", "different"],
      },
      {
        id: "print-resume",
        question: "How do I print my resume?",
        answer:
          "Click Save as PDF in the editor (or Download -> Print on Templates) and select your connected printer instead of Save as PDF.",
        keywords: ["paper", "printer", "physical copy"],
      },
      {
        id: "grayscale-readability",
        question: "How do I check grayscale readability?",
        answer:
          "Open Templates (/preview) and toggle Grayscale in the top customization toolbar (or Settings sheet on mobile) to inspect contrast without color accents before printing or emailing.",
        action: { label: "Browse Templates", href: "/preview" },
        keywords: ["black and white", "contrast", "ink", "monochrome"],
      },
    ],
  },
  {
    id: "publishing-privacy",
    title: "Publishing & Privacy",
    navLabel: "Sharing",
    icon: "globe",
    items: [
      {
        id: "publish-resume",
        question: "How do I publish a resume?",
        answer:
          "Open Share in the editor bar (or ... -> Manage sharing on My Resumes), choose Live version or Fixed version, select visible contact details, and click Publish resume to generate your share link and QR code.",
        action: {
          label: "Manage Published Links",
          href: "/dashboard?filter=published",
        },
        keywords: ["share", "public", "qr", "live", "snapshot"],
      },
      {
        id: "what-is-published",
        question: "What is a published resume?",
        answer:
          "A published resume is a public web page at /r/<slug> accompanied by an optional QR code and PDF download button. It displays only the chosen resume draft and the specific contact fields you turned on.",
        keywords: ["public page", "recruiter", "qr code", "link"],
      },
      {
        id: "who-can-access",
        question: "Who can access my published resume?",
        answer:
          "Every resume starts private to your account. After you publish, anyone who has the link can view it. Search engine indexing remains turned off unless you enable Allow search engine indexing.",
        keywords: ["private", "privacy", "search engine", "index", "noindex"],
      },
      {
        id: "copy-public-link",
        question: "How do I copy my public link?",
        answer:
          "Click Copy Link inside the Share dialog, or filter My Resumes by Published and select Copy public link from the card ... menu.",
        action: {
          label: "Manage Published Links",
          href: "/dashboard?filter=published",
        },
        keywords: ["url", "slug", "clipboard", "share link", "public url"],
      },
      {
        id: "revoke-link",
        question: "How do I revoke a shared link?",
        answer:
          "Open Share from the editor or My Resumes -> Published. Choose Unpublish to hide it temporarily, Rotate link to issue a new URL and disable the old one, or Revoke link to stop access immediately.",
        action: {
          label: "Manage Published Links",
          href: "/dashboard?filter=published",
        },
        keywords: ["unpublish", "disable", "rotate", "stop sharing", "delete link"],
      },
      {
        id: "visible-contact-info",
        question: "How do I manage visible contact information?",
        answer:
          "In the Share panel under Visible contact details, check or uncheck Name, Email, Phone, Location, LinkedIn, GitHub, Portfolio, and custom links, then click Save settings. Any contact info written inside summary text itself stays visible.",
        keywords: ["hide phone", "hide email", "privacy", "mask", "contact details"],
      },
      {
        id: "live-vs-fixed",
        question: "Does editing a resume update the published version?",
        answer:
          "Only if Published version is set to Live version. If you chose Fixed version, the public link shows the frozen snapshot captured when you published until you click Publish latest version.",
        keywords: ["live", "fixed", "snapshot", "update", "sync"],
      },
    ],
  },
  {
    id: "account-security",
    title: "Account & Security",
    navLabel: "Account",
    icon: "shield",
    items: [
      {
        id: "sign-in-google",
        question: "How do I sign in with Google?",
        answer:
          "On the sign-in page (/sign-in), click Continue with Google (or confirm the One Tap prompt if shown). Your Career Profile, saved resumes, and published links stay linked to your Google account.",
        keywords: ["google", "oauth", "one tap", "login", "sign in"],
      },
      {
        id: "sync-devices",
        question: "How do I sync my resumes across devices?",
        answer:
          "Sign in with the same Google account or email and password on any browser or device. Your Career Profile, resume drafts, and active public links sync automatically.",
        action: { label: "Open Account Settings", href: "/settings" },
        keywords: ["cloud", "devices", "browser", "sync"],
      },
      {
        id: "set-password",
        question: "How do I set a password?",
        answer:
          "Open Account Settings and look under Password and security. Accounts created with Google only can click Set password (verifying with Google first) and enter a password of at least 8 characters (12+ recommended) to also enable email sign-in.",
        action: { label: "Open Account Settings", href: "/settings" },
        keywords: ["password", "google", "link password", "set password", "security"],
      },
      {
        id: "change-password",
        question: "How do I change my password?",
        answer:
          "Open Account Settings, go to Password and security, and click Change password. Enter your current password followed by your new password to update your sign-in credentials.",
        action: { label: "Open Account Settings", href: "/settings" },
        keywords: ["update password", "new password", "current password", "security"],
      },
      {
        id: "forgot-password",
        question: "How do I reset a forgotten password?",
        answer:
          "Enter your email on /sign-in and select Forgot password?, or choose the password reset option inside Account Settings -> Change password to send a reset email to your inbox.",
        action: { label: "Open Account Settings", href: "/settings" },
        keywords: ["reset", "forgot", "email link", "recover"],
      },
      {
        id: "app-appearance",
        question: "How do I change the application appearance?",
        answer:
          "Open your account menu in the top-right bar to switch between Light, Dark, and System, or adjust Appearance inside Account Settings.",
        action: { label: "Open Account Settings", href: "/settings" },
        keywords: ["theme", "dark", "light", "system", "appearance"],
      },
      {
        id: "sign-out",
        question: "How do I sign out?",
        answer:
          "Click your avatar in the top-right corner and select Sign Out, or click Sign out inside Account Settings. Signing out also clears cached workspace drafts on the current browser.",
        action: { label: "Open Account Settings", href: "/settings" },
        keywords: ["logout", "log out", "session", "clear cache"],
      },
      {
        id: "delete-account",
        question: "How do I delete my account?",
        answer:
          "Open Account Settings, scroll to Delete account, type DELETE to confirm, and verify with your password or Google account. This permanently removes your Career Profile, saved resumes, active published links, and sign-in account.",
        action: { label: "Open Account Settings", href: "/settings" },
        keywords: ["erase", "remove", "permanently", "danger", "close account"],
      },
    ],
  },
] as const;

const LEGACY_HASH_ALIASES: Record<string, string> = {
  "set-change-password": "set-password",
  "manage-links": "copy-public-link",
  "public-url": "copy-public-link",
  autofit: "auto-fit",
  ats: "ats-score",
  docx: "download-docx",
  pdf: "download-pdf",
  export: "download-pdf",
  publish: "publish-resume",
};

const VALID_FAQ_IDS = new Set<string>(
  HELP_CATEGORIES.flatMap((category) => category.items.map((item) => item.id))
);

export function resolveHelpDeepLinkId(rawHashOrId?: string | null): string | null {
  if (!rawHashOrId) return null;
  const normalized = rawHashOrId.replace(/^#/, "").trim().toLowerCase();
  if (!normalized) return null;

  const stripped = normalized
    .replace(/^help-item-/, "")
    .replace(/^help-q-/, "")
    .replace(/^help-a-/, "");

  const resolved = LEGACY_HASH_ALIASES[stripped] ?? stripped;
  return VALID_FAQ_IDS.has(resolved) ? resolved : null;
}

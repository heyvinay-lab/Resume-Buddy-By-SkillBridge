"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  Wand2,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import {
  countNonWhitespaceChars,
  MIN_PASTE_NON_WS_CHARS,
  ResumeSourceInput,
  type ResumeInputTab,
} from "@/components/resume/ResumeSourceInput";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiClientError,
  fetchMasterBank,
  ingestResume,
  submitOnboarding,
  type MasterBankItemInput,
} from "@/lib/api/client";
import type {
  LanguageEntry,
  MasterBankItemType,
  ResumeTemplateId,
} from "@/types/resume";

interface EditableCareerEntry {
  localId: string;
  item_type: MasterBankItemType;
  title: string;
  subtitle: string;
  location: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  bulletsText: string;
  tagsText: string;
  live_url: string;
  github_url: string;
  gpa_or_score: string;
  year_label: string;
}

interface SectionConfig {
  type: MasterBankItemType;
  heading: string;
  addLabel: string;
  titleLabel: string;
  titlePlaceholder: string;
  subtitleLabel?: string;
  subtitlePlaceholder?: string;
  showLocation?: boolean;
  showDates?: boolean;
  showBullets?: boolean;
  showTags?: boolean;
  showProjectLinks?: boolean;
  showAcademicMeta?: boolean;
  showYearMeta?: boolean;
}

const CAREER_SECTIONS: ReadonlyArray<SectionConfig> = [
  {
    type: "experience",
    heading: "Work Experience",
    addLabel: "Add Experience",
    titleLabel: "Role / Job Title *",
    titlePlaceholder: "e.g., Software Engineer Intern",
    subtitleLabel: "Company / Organization",
    subtitlePlaceholder: "e.g., SkillBridge",
    showLocation: true,
    showDates: true,
    showBullets: true,
    showTags: true,
  },
  {
    type: "project",
    heading: "Projects",
    addLabel: "Add Project",
    titleLabel: "Project Name *",
    titlePlaceholder: "e.g., SwipePix",
    subtitleLabel: "Tagline / Tech Stack Summary",
    subtitlePlaceholder: "e.g., Offline Android Media Manager",
    showDates: true,
    showBullets: true,
    showTags: true,
    showProjectLinks: true,
  },
  {
    type: "education",
    heading: "Education",
    addLabel: "Add Education",
    titleLabel: "Degree / Program *",
    titlePlaceholder: "e.g., B.Tech in Computer Science",
    subtitleLabel: "University / Institution",
    subtitlePlaceholder: "e.g., MAKAUT / Heritage Institute",
    showLocation: true,
    showDates: true,
    showAcademicMeta: true,
    showBullets: true,
  },
  {
    type: "skill",
    heading: "Technical Skills",
    addLabel: "Add Skill Category",
    titleLabel: "Category Name *",
    titlePlaceholder: "e.g., Languages & Frameworks",
    showTags: true,
  },
  {
    type: "certification",
    heading: "Certifications",
    addLabel: "Add Certification",
    titleLabel: "Certification Title *",
    titlePlaceholder: "e.g., AWS Certified Cloud Practitioner",
    subtitleLabel: "Issuing Organization",
    subtitlePlaceholder: "e.g., Amazon Web Services",
    showYearMeta: true,
  },
  {
    type: "achievement",
    heading: "Achievements",
    addLabel: "Add Achievement",
    titleLabel: "Achievement / Award *",
    titlePlaceholder: "e.g., Winner — National Hackathon",
    subtitleLabel: "Event / Organizer",
    subtitlePlaceholder: "e.g., Smart India Hackathon",
    showYearMeta: true,
    showBullets: true,
  },
];

function makeLocalId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `entry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function emptyEntry(type: MasterBankItemType): EditableCareerEntry {
  return {
    localId: makeLocalId(),
    item_type: type,
    title: "",
    subtitle: "",
    location: "",
    start_date: "",
    end_date: "",
    is_current: false,
    bulletsText: "",
    tagsText: "",
    live_url: "",
    github_url: "",
    gpa_or_score: "",
    year_label: "",
  };
}

function toEditableEntry(item: MasterBankItemInput): EditableCareerEntry {
  return {
    localId: makeLocalId(),
    item_type: item.item_type,
    title: item.title ?? "",
    subtitle: item.subtitle ?? "",
    location: item.location ?? "",
    start_date: item.start_date ?? "",
    end_date: item.end_date ?? "",
    is_current: Boolean(item.is_current),
    bulletsText: (item.bullets ?? []).join("\n"),
    tagsText: (item.tags ?? []).join(", "),
    live_url: item.metadata?.live_url ?? "",
    github_url: item.metadata?.github_url ?? "",
    gpa_or_score: item.metadata?.gpa_or_score ?? "",
    year_label: item.metadata?.year_label ?? item.end_date ?? "",
  };
}

function toApiItem(entry: EditableCareerEntry, sortOrder: number): MasterBankItemInput | null {
  const title = entry.title.trim();
  if (!title) return null;

  const bullets = entry.bulletsText
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const tags = entry.tagsText
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  return {
    item_type: entry.item_type,
    title,
    subtitle: entry.subtitle.trim() || null,
    location: entry.location.trim() || null,
    start_date: entry.start_date.trim() || null,
    end_date: entry.is_current ? null : entry.end_date.trim() || null,
    is_current: entry.is_current,
    bullets,
    tags,
    metadata: {
      ...(entry.live_url.trim() ? { live_url: entry.live_url.trim() } : {}),
      ...(entry.github_url.trim() ? { github_url: entry.github_url.trim() } : {}),
      ...(entry.gpa_or_score.trim()
        ? { gpa_or_score: entry.gpa_or_score.trim() }
        : {}),
      ...(entry.year_label.trim()
        ? { year_label: entry.year_label.trim() }
        : {}),
    },
    sort_order: sortOrder,
  };
}

export default function OnboardingPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [initializing, setInitializing] = useState(true);
  const [autofilledFromAccount, setAutofilledFromAccount] = useState(false);

  // Top Auto-Fill From Resume Bar State
  const [resumeMode, setResumeMode] = useState<ResumeInputTab>("file");
  const [rawResumeText, setRawResumeText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [error422, setError422] = useState<string | null>(null);

  // Form Fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [languages, setLanguages] = useState<LanguageEntry[]>([]);
  const [entries, setEntries] = useState<EditableCareerEntry[]>([]);
  const [baseTemplateId, setBaseTemplateId] =
    useState<ResumeTemplateId>("portfolio-v1");

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authLoading || !user) return;
    const currentUser = user;
    let active = true;

    async function loadInitial() {
      try {
        const bank = await fetchMasterBank((msg) =>
          showToast({ type: "error", message: msg })
        );
        if (!active) return;

        const p = bank.profile;
        const resolvedName =
          p.full_name?.trim() || currentUser.displayName?.trim() || "";
        const resolvedEmail =
          p.email?.trim() || currentUser.email?.trim() || "";

        if (
          (!p.full_name?.trim() && currentUser.displayName) ||
          (!p.email?.trim() && currentUser.email)
        ) {
          setAutofilledFromAccount(true);
        }

        setFullName(resolvedName);
        setEmail(resolvedEmail);
        setPhone(p.phone ?? "");
        setLocation(p.location ?? "");
        setGithubUrl(p.github_url ?? "");
        setLinkedinUrl(p.linkedin_url ?? "");
        setPortfolioUrl(p.portfolio_url ?? "");
        setSummary(p.summary ?? "");
        setLanguages(p.languages ?? []);
        setEntries(bank.items.map((item) => toEditableEntry(item)));
      } catch {
        // Fallback directly to Firebase Auth metadata if fetch errors
        if (!active) return;
        setFullName(currentUser.displayName ?? "");
        setEmail(currentUser.email ?? "");
      } finally {
        if (active) setInitializing(false);
      }
    }

    loadInitial();
    return () => {
      active = false;
    };
  }, [authLoading, user, showToast]);

  const handleAutoFillFromResume = async () => {
    setError422(null);

    if (resumeMode === "file" && !selectedFile) {
      showToast({
        type: "error",
        message: "Select a .pdf or .docx resume file first.",
      });
      return;
    }

    if (
      resumeMode === "paste" &&
      countNonWhitespaceChars(rawResumeText) < MIN_PASTE_NON_WS_CHARS
    ) {
      showToast({
        type: "error",
        message: `Paste at least ${MIN_PASTE_NON_WS_CHARS} characters of resume text first.`,
      });
      return;
    }

    setExtracting(true);
    try {
      const res = await ingestResume(
        resumeMode === "file" && selectedFile
          ? { file: selectedFile, autoSave: false }
          : { rawText: rawResumeText, autoSave: false }
      );

      const { profile: parsedProfile, items: parsedItems } = res.draft;

      setFullName((prev) => parsedProfile.full_name?.trim() || prev);
      setEmail((prev) => parsedProfile.email?.trim() || prev);
      setPhone(parsedProfile.phone?.trim() || "");
      setLocation(parsedProfile.location?.trim() || "");
      setGithubUrl(parsedProfile.github_url?.trim() || "");
      setLinkedinUrl(parsedProfile.linkedin_url?.trim() || "");
      setPortfolioUrl(parsedProfile.portfolio_url?.trim() || "");
      setSummary(parsedProfile.summary?.trim() || "");
      if (parsedProfile.languages && parsedProfile.languages.length > 0) {
        setLanguages(parsedProfile.languages);
      }

      if (parsedItems.length > 0) {
        setEntries(parsedItems.map((item) => toEditableEntry(item)));
      }

      showToast({
        type: "success",
        message: `Populated form with ${parsedItems.length} item(s) via ${res.provider_used}. Review below and click Save Profile & Continue.`,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 422) {
        setError422(err.message);
      } else {
        showToast({
          type: "error",
          message:
            err instanceof Error
              ? err.message
              : "Could not extract resume fields.",
        });
      }
    } finally {
      setExtracting(false);
    }
  };

  const updateEntry = (
    localId: string,
    patch: Partial<EditableCareerEntry>
  ) => {
    setEntries((prev) =>
      prev.map((entry) =>
        entry.localId === localId ? { ...entry, ...patch } : entry
      )
    );
  };

  const removeEntry = (localId: string) => {
    setEntries((prev) => prev.filter((entry) => entry.localId !== localId));
  };

  const addEntry = (type: MasterBankItemType) => {
    setEntries((prev) => [...prev, emptyEntry(type)]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!fullName.trim()) {
      showToast({
        type: "error",
        message: "Full Name is required to build your base resume.",
      });
      return;
    }

    const validItems = entries
      .map((entry, idx) => toApiItem(entry, idx))
      .filter((item): item is MasterBankItemInput => item !== null);

    if (validItems.length === 0 && !summary.trim()) {
      showToast({
        type: "error",
        message:
          "Add a Professional Summary or at least one career entry (or auto-fill from your resume above).",
      });
      return;
    }

    setSubmitting(true);
    try {
      const cleanedLanguages = languages
        .map((l) => ({
          name: l.name.trim(),
          proficiency: l.proficiency.trim() || "Professional",
        }))
        .filter((l) => l.name.length > 0);

      await submitOnboarding(
        {
          profile: {
            full_name: fullName.trim(),
            email: email.trim() || null,
            phone: phone.trim() || null,
            location: location.trim() || null,
            github_url: githubUrl.trim() || null,
            linkedin_url: linkedinUrl.trim() || null,
            portfolio_url: portfolioUrl.trim() || null,
            summary: summary.trim() || null,
            languages: cleanedLanguages,
          },
          items: validItems,
          template_id: baseTemplateId,
        },
        (msg) => showToast({ type: "error", message: msg })
      );

      showToast({
        type: "success",
        message: "Profile saved and your Main Resume (Base) is ready!",
      });
      router.push("/dashboard");
    } catch {
      setSubmitting(false);
    }
  };

  const autoFillReady =
    resumeMode === "file"
      ? selectedFile !== null
      : countNonWhitespaceChars(rawResumeText) >= MIN_PASTE_NON_WS_CHARS;

  return (
    <AppShell
      title="Set Up Your Profile"
      subtitle="Auto-fill from an existing resume or complete your details manually. This builds your permanent Profile and Main Base Resume."
    >
      {initializing ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-border bg-surface">
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
        </div>
      ) : (
        <div className="mx-auto max-w-4xl space-y-6">
          {/* Top Bar: Auto-Fill From Current Resume */}
          <section className="space-y-4 rounded-2xl border border-accent/35 bg-surface p-5 shadow-xs sm:p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-accent">
                  <Wand2 className="h-3 w-3" />
                  Fast Track
                </span>
                <h2 className="mt-1 font-display text-lg font-bold text-ink">
                  Auto-Fill From Current Resume
                </h2>
                <p className="text-xs text-ink-muted">
                  Upload a `.pdf` / `.docx` or paste your resume text to
                  auto-populate every field below for review.
                </p>
              </div>
              {autofilledFromAccount ? (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[11px] font-medium text-emerald-800">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Name &amp; email pre-filled from account
                </span>
              ) : null}
            </div>

            <ResumeSourceInput
              mode={resumeMode}
              onModeChange={setResumeMode}
              rawText={rawResumeText}
              onRawTextChange={setRawResumeText}
              selectedFile={selectedFile}
              onFileSelect={setSelectedFile}
              disabled={extracting || submitting}
              error422={error422}
              onClearError422={() => setError422(null)}
              recommendedPasteBadge={false}
              rows={5}
            />

            <div className="flex items-center justify-end">
              <button
                type="button"
                disabled={extracting || submitting || !autoFillReady}
                onClick={handleAutoFillFromResume}
                className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {extracting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-purple-300" />
                )}
                {extracting ? "Populating Form Fields..." : "Auto-Fill Form Fields"}
              </button>
            </div>
          </section>

          {/* Main Editable Onboarding Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Personal & Contact Card */}
            <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-2xs sm:p-6">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
                  Step 1 • Personal Info &amp; Links
                </p>
                <h2 className="font-display text-lg font-bold text-ink">
                  Contact, Portfolio Links &amp; Summary
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ob-name"
                    className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
                  >
                    Full Name *
                  </label>
                  <input
                    id="ob-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Vinay Kumar"
                    className="w-full rounded-xl border border-border px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ob-email"
                    className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
                  >
                    Email
                  </label>
                  <input
                    id="ob-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-border px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ob-phone"
                    className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
                  >
                    Phone
                  </label>
                  <input
                    id="ob-phone"
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    className="w-full rounded-xl border border-border px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ob-location"
                    className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
                  >
                    Location
                  </label>
                  <input
                    id="ob-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Bengaluru, India"
                    className="w-full rounded-xl border border-border px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ob-github"
                    className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
                  >
                    GitHub URL
                  </label>
                  <input
                    id="ob-github"
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/username"
                    className="w-full rounded-xl border border-border px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ob-linkedin"
                    className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
                  >
                    LinkedIn URL
                  </label>
                  <input
                    id="ob-linkedin"
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/username"
                    className="w-full rounded-xl border border-border px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="ob-portfolio"
                    className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
                  >
                    Portfolio / Website URL
                  </label>
                  <input
                    id="ob-portfolio"
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://yourportfolio.dev"
                    className="w-full rounded-xl border border-border px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="ob-summary"
                  className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted"
                >
                  Professional Summary
                </label>
                <textarea
                  id="ob-summary"
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Concise summary of your engineering background, focus stack, and standout projects..."
                  className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm leading-relaxed text-ink focus:border-accent focus:outline-none"
                />
              </div>

              {/* Languages */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    Languages
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setLanguages((prev) => [
                        ...prev,
                        { name: "", proficiency: "Professional" },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-ink hover:border-accent"
                  >
                    <Plus className="h-3 w-3" />
                    Add Language
                  </button>
                </div>

                {languages.map((lang, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <input
                      type="text"
                      value={lang.name}
                      onChange={(e) =>
                        setLanguages((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, name: e.target.value } : l
                          )
                        )
                      }
                      placeholder="Language (e.g., English)"
                      className="rounded-lg border border-border px-3 py-1.5 text-xs text-ink sm:col-span-5"
                    />
                    <input
                      type="text"
                      value={lang.proficiency}
                      onChange={(e) =>
                        setLanguages((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, proficiency: e.target.value } : l
                          )
                        )
                      }
                      placeholder="Proficiency (e.g., Fluent)"
                      className="rounded-lg border border-border px-3 py-1.5 text-xs text-ink sm:col-span-6"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setLanguages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove language"
                      className="inline-flex items-center justify-center rounded-lg border border-border p-1.5 text-ink-muted hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Career Sections */}
            {CAREER_SECTIONS.map((section) => {
              const sectionEntries = entries.filter(
                (entry) => entry.item_type === section.type
              );
              return (
                <section
                  key={section.type}
                  className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-2xs sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-ink">
                        {section.heading}
                      </h3>
                      <p className="font-mono text-[11px] text-ink-muted">
                        {sectionEntries.length} item(s)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => addEntry(section.type)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {section.addLabel}
                    </button>
                  </div>

                  {sectionEntries.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border bg-canvas/50 px-4 py-4 text-xs text-ink-muted">
                      No {section.heading.toLowerCase()} entries yet. Click{" "}
                      <strong>{section.addLabel}</strong> or use Auto-Fill above.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {sectionEntries.map((entry) => (
                        <div
                          key={entry.localId}
                          className="space-y-3 rounded-xl border border-border bg-canvas/50 p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                                  {section.titleLabel}
                                </label>
                                <input
                                  type="text"
                                  value={entry.title}
                                  onChange={(e) =>
                                    updateEntry(entry.localId, {
                                      title: e.target.value,
                                    })
                                  }
                                  placeholder={section.titlePlaceholder}
                                  className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none"
                                />
                              </div>

                              {section.subtitleLabel ? (
                                <div>
                                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                                    {section.subtitleLabel}
                                  </label>
                                  <input
                                    type="text"
                                    value={entry.subtitle}
                                    onChange={(e) =>
                                      updateEntry(entry.localId, {
                                        subtitle: e.target.value,
                                      })
                                    }
                                    placeholder={section.subtitlePlaceholder}
                                    className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                                  />
                                </div>
                              ) : null}
                            </div>

                            <button
                              type="button"
                              onClick={() => removeEntry(entry.localId)}
                              aria-label="Remove entry"
                              className="mt-5 rounded-lg border border-border bg-surface p-1.5 text-ink-muted hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {section.showLocation || section.showDates ? (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                              {section.showLocation ? (
                                <input
                                  type="text"
                                  value={entry.location}
                                  onChange={(e) =>
                                    updateEntry(entry.localId, {
                                      location: e.target.value,
                                    })
                                  }
                                  placeholder="Location (optional)"
                                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
                                />
                              ) : null}
                              {section.showDates ? (
                                <>
                                  <input
                                    type="text"
                                    value={entry.start_date}
                                    onChange={(e) =>
                                      updateEntry(entry.localId, {
                                        start_date: e.target.value,
                                      })
                                    }
                                    placeholder="Start (e.g., Jan 2025)"
                                    className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
                                  />
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      disabled={entry.is_current}
                                      value={
                                        entry.is_current ? "Present" : entry.end_date
                                      }
                                      onChange={(e) =>
                                        updateEntry(entry.localId, {
                                          end_date: e.target.value,
                                        })
                                      }
                                      placeholder="End (e.g., 2026)"
                                      className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink disabled:bg-canvas"
                                    />
                                    <label className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-ink-muted">
                                      <input
                                        type="checkbox"
                                        checked={entry.is_current}
                                        onChange={(e) =>
                                          updateEntry(entry.localId, {
                                            is_current: e.target.checked,
                                          })
                                        }
                                        className="accent-accent"
                                      />
                                      Current
                                    </label>
                                  </div>
                                </>
                              ) : null}
                            </div>
                          ) : null}

                          {section.showProjectLinks ? (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <input
                                type="url"
                                value={entry.live_url}
                                onChange={(e) =>
                                  updateEntry(entry.localId, {
                                    live_url: e.target.value,
                                  })
                                }
                                placeholder="Live Demo URL (optional)"
                                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
                              />
                              <input
                                type="url"
                                value={entry.github_url}
                                onChange={(e) =>
                                  updateEntry(entry.localId, {
                                    github_url: e.target.value,
                                  })
                                }
                                placeholder="GitHub Repo URL (optional)"
                                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
                              />
                            </div>
                          ) : null}

                          {section.showAcademicMeta ? (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <input
                                type="text"
                                value={entry.gpa_or_score}
                                onChange={(e) =>
                                  updateEntry(entry.localId, {
                                    gpa_or_score: e.target.value,
                                  })
                                }
                                placeholder="GPA / Percentage (optional)"
                                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
                              />
                              <input
                                type="text"
                                value={entry.year_label}
                                onChange={(e) =>
                                  updateEntry(entry.localId, {
                                    year_label: e.target.value,
                                  })
                                }
                                placeholder="Display Year Label (e.g., 2023 – 2027)"
                                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
                              />
                            </div>
                          ) : null}

                          {section.showYearMeta ? (
                            <input
                              type="text"
                              value={entry.year_label}
                              onChange={(e) =>
                                updateEntry(entry.localId, {
                                  year_label: e.target.value,
                                })
                              }
                              placeholder="Year / Date Label (e.g., 2026)"
                              className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink sm:w-1/2"
                            />
                          ) : null}

                          {section.showTags ? (
                            <div>
                              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                                Skills / Tech Tags (comma-separated)
                              </label>
                              <input
                                type="text"
                                value={entry.tagsText}
                                onChange={(e) =>
                                  updateEntry(entry.localId, {
                                    tagsText: e.target.value,
                                  })
                                }
                                placeholder="TypeScript, React, Next.js, PostgreSQL"
                                className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-ink"
                              />
                            </div>
                          ) : null}

                          {section.showBullets ? (
                            <div>
                              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                                Highlights / Bullet Points (one per line)
                              </label>
                              <textarea
                                rows={3}
                                value={entry.bulletsText}
                                onChange={(e) =>
                                  updateEntry(entry.localId, {
                                    bulletsText: e.target.value,
                                  })
                                }
                                placeholder="Built end-to-end authentication flow..."
                                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs leading-relaxed text-ink"
                              />
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}

            {/* Base Resume Template Choice + Submit */}
            <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
                    Final Step • Main Resume (Base)
                  </p>
                  <h3 className="font-display text-base font-bold text-ink">
                    Default Template for Your Base Resume
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Submitting saves your permanent Profile and immediately
                    creates your Main Resume (Base) on your home screen.
                  </p>
                </div>

                <select
                  aria-label="Base resume template"
                  value={baseTemplateId}
                  onChange={(e) =>
                    setBaseTemplateId(e.target.value as ResumeTemplateId)
                  }
                  className="rounded-xl border border-border bg-canvas px-3.5 py-2 text-xs font-semibold text-ink focus:border-accent focus:outline-none"
                >
                  {TEMPLATE_REGISTRY.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end border-t border-border pt-4">
                <button
                  type="submit"
                  disabled={submitting || extracting}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {submitting
                    ? "Saving Profile & Creating Base Resume..."
                    : "Save Profile & Continue"}
                  {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
                </button>
              </div>
            </section>
          </form>
        </div>
      )}
    </AppShell>
  );
}

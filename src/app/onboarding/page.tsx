"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  FileText,
  FolderGit2,
  GraduationCap,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  UserRound,
  Wand2,
  Wrench,
} from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  countNonWhitespaceChars,
  MIN_PASTE_NON_WS_CHARS,
  ResumeSourceInput,
  type ResumeInputTab,
} from "@/components/resume/ResumeSourceInput";
import { ResumeThumbnail } from "@/components/resume/ResumeThumbnail";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { ThemeSwitcher } from "@/components/theme/ThemeSwitcher";
import { BrandMark } from "@/components/ui/MotionPrimitives";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiClientError,
  fetchMasterBank,
  ingestResume,
  submitOnboarding,
  type MasterBankItemInput,
} from "@/lib/api/client";
import {
  EDITORIAL_TRANSITION,
  SNAPPY_SPRING,
  staggerContainer,
  staggerItem,
} from "@/lib/motion";
import {
  buildBaseResumeContent,
  hasCompletedOnboarding,
} from "@/lib/resume/base-resume";
import { recordAutoSpacingPreference } from "@/lib/resume/spacing-preference";
import type {
  LanguageEntry,
  MasterBankItem,
  MasterBankItemType,
  Profile,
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

type AccordionKey = "basics" | "summary" | "work" | "credentials";

const CAREER_SECTION_MAP: Record<MasterBankItemType, SectionConfig> = {
  experience: {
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
  project: {
    type: "project",
    heading: "Projects",
    addLabel: "Add Project",
    titleLabel: "Project Name *",
    titlePlaceholder: "e.g., SwipePix",
    subtitleLabel: "Tagline / Tech Summary",
    subtitlePlaceholder: "e.g., Offline Android Media Manager",
    showDates: true,
    showBullets: true,
    showTags: true,
    showProjectLinks: true,
  },
  education: {
    type: "education",
    heading: "Education",
    addLabel: "Add Education",
    titleLabel: "Degree / Program *",
    titlePlaceholder: "e.g., B.Tech in Computer Science",
    subtitleLabel: "University / Institution",
    subtitlePlaceholder: "e.g., Heritage Institute of Technology",
    showLocation: true,
    showDates: true,
    showAcademicMeta: true,
    showBullets: true,
  },
  skill: {
    type: "skill",
    heading: "Technical Skills",
    addLabel: "Add Skill Group",
    titleLabel: "Category Name *",
    titlePlaceholder: "e.g., Languages & Frameworks",
    showTags: true,
  },
  certification: {
    type: "certification",
    heading: "Certifications",
    addLabel: "Add Certification",
    titleLabel: "Certification Title *",
    titlePlaceholder: "e.g., AWS Certified Cloud Practitioner",
    subtitleLabel: "Issuing Organization",
    subtitlePlaceholder: "e.g., Amazon Web Services",
    showYearMeta: true,
  },
  achievement: {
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
};

const EXTRACTION_STAGES = [
  "Reading your resume structure...",
  "Organizing roles, projects, education & skills...",
  "Preparing your live 1-page A4 preview...",
] as const;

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

function toApiItem(
  entry: EditableCareerEntry,
  sortOrder: number
): MasterBankItemInput | null {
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
      ...(entry.github_url.trim()
        ? { github_url: entry.github_url.trim() }
        : {}),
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
  const [step, setStep] = useState<1 | 2>(1);
  const [autofilledFromAccount, setAutofilledFromAccount] = useState(false);

  // Step 1: Import / Auto-Fill
  const [resumeMode, setResumeMode] = useState<ResumeInputTab>("paste");
  const [rawResumeText, setRawResumeText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractStage, setExtractStage] = useState(0);
  const [error422, setError422] = useState<string | null>(null);

  // Step 2: Review Accordions & Form State
  const [openSection, setOpenSection] = useState<AccordionKey>("basics");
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

        if (hasCompletedOnboarding(p, bank.items)) {
          setStep(2);
        }
      } catch {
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

  useEffect(() => {
    if (!extracting) return;
    const timer = window.setInterval(() => {
      setExtractStage((prev) => Math.min(prev + 1, EXTRACTION_STAGES.length - 1));
    }, 1050);
    return () => window.clearInterval(timer);
  }, [extracting]);

  const handleSkip = () => {
    if (typeof window !== "undefined" && user?.uid) {
      window.sessionStorage.setItem(`rb_onboarding_skipped_${user.uid}`, "1");
    }
    router.push("/dashboard");
  };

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

    setExtractStage(0);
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
        message: `Extracted ${parsedItems.length} career item(s). Review everything next to your live preview.`,
      });
      setOpenSection(parsedItems.length > 0 ? "work" : "basics");
      setStep(2);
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
      setOpenSection("basics");
      showToast({
        type: "error",
        message: "Full Name is required to build your Main Resume.",
      });
      return;
    }

    const validItems = entries
      .map((entry, idx) => toApiItem(entry, idx))
      .filter((item): item is MasterBankItemInput => item !== null);

    if (validItems.length === 0 && !summary.trim()) {
      setOpenSection("summary");
      showToast({
        type: "error",
        message:
          "Add a Professional Summary or at least one career entry before continuing.",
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

      const res = await submitOnboarding(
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

      if (res.base_resume?.id) {
        recordAutoSpacingPreference(res.base_resume.id);
      }

      if (typeof window !== "undefined" && user?.uid) {
        window.sessionStorage.removeItem(`rb_onboarding_skipped_${user.uid}`);
      }

      showToast({
        type: "success",
        message: "Profile saved and your Main Resume (Base) is ready!",
      });
      router.push("/dashboard");
    } catch {
      setSubmitting(false);
    }
  };

  // Readiness meter
  const readiness = useMemo(() => {
    let score = 0;
    if (fullName.trim()) score += 25;
    if (email.trim() || phone.trim() || location.trim()) score += 10;
    if (summary.trim().length >= 20) score += 25;
    if (
      entries.some(
        (e) =>
          (e.item_type === "experience" || e.item_type === "project") &&
          e.title.trim().length > 0
      )
    ) {
      score += 25;
    }
    if (
      entries.some(
        (e) =>
          (e.item_type === "education" ||
            e.item_type === "skill" ||
            e.item_type === "certification" ||
            e.item_type === "achievement") &&
          e.title.trim().length > 0
      )
    ) {
      score += 15;
    }
    return Math.min(100, score);
  }, [fullName, email, phone, location, summary, entries]);

  // Live scaled A4 preview content computed directly from form state
  const livePreviewContent = useMemo(() => {
    const nowIso = "2026-01-01T00:00:00.000Z";
    const previewProfile: Profile = {
      id: user?.uid ?? "preview",
      full_name: fullName.trim() || "Your Name",
      email: email.trim() || null,
      phone: phone.trim() || null,
      location: location.trim() || null,
      github_url: githubUrl.trim() || null,
      linkedin_url: linkedinUrl.trim() || null,
      portfolio_url: portfolioUrl.trim() || null,
      summary:
        summary.trim() ||
        "Add a concise professional summary or career objective to see how it anchors the top of your resume.",
      languages: languages.filter((l) => l.name.trim().length > 0),
      is_guest: false,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const previewItems: MasterBankItem[] = entries
      .map((entry, idx) => {
        const apiItem = toApiItem(entry, idx);
        if (!apiItem) return null;
        return {
          id: entry.localId,
          user_id: user?.uid ?? "preview",
          item_type: apiItem.item_type,
          title: apiItem.title,
          subtitle: apiItem.subtitle ?? null,
          location: apiItem.location ?? null,
          start_date: apiItem.start_date ?? null,
          end_date: apiItem.end_date ?? null,
          is_current: Boolean(apiItem.is_current),
          bullets: apiItem.bullets ?? [],
          tags: apiItem.tags ?? [],
          metadata: apiItem.metadata ?? {},
          sort_order: idx,
          created_at: nowIso,
          updated_at: nowIso,
        } satisfies MasterBankItem;
      })
      .filter((item): item is MasterBankItem => item !== null);

    return buildBaseResumeContent(previewProfile, previewItems);
  }, [
    user?.uid,
    fullName,
    email,
    phone,
    location,
    githubUrl,
    linkedinUrl,
    portfolioUrl,
    summary,
    languages,
    entries,
  ]);

  const firstName =
    fullName.trim().split(/\s+/)[0] ||
    user?.displayName?.trim().split(/\s+/)[0] ||
    "there";

  const autoFillReady =
    resumeMode === "file"
      ? selectedFile !== null
      : countNonWhitespaceChars(rawResumeText) >= MIN_PASTE_NON_WS_CHARS;

  const renderEntryCard = (entry: EditableCareerEntry, index: number) => {
    const config = CAREER_SECTION_MAP[entry.item_type];
    const parsedTags = entry.tagsText
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    return (
      <motion.div
        key={entry.localId}
        layout
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={EDITORIAL_TRANSITION}
        className="space-y-3 rounded-2xl border border-border bg-canvas/55 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent dark:text-purple-300">
              {config.heading}
            </span>
            <span className="text-xs font-medium text-ink-muted">
              #{index + 1}
            </span>
          </div>
          <button
            type="button"
            onClick={() => removeEntry(entry.localId)}
            aria-label="Remove entry"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-ink-muted transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className={config.subtitleLabel ? "" : "sm:col-span-2"}>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              {config.titleLabel}
            </label>
            <input
              type="text"
              value={entry.title}
              onChange={(e) =>
                updateEntry(entry.localId, { title: e.target.value })
              }
              placeholder={config.titlePlaceholder}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 dark:border-white/10 dark:bg-[#0B0B0F]"
            />
          </div>

          {config.subtitleLabel ? (
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                {config.subtitleLabel}
              </label>
              <input
                type="text"
                value={entry.subtitle}
                onChange={(e) =>
                  updateEntry(entry.localId, { subtitle: e.target.value })
                }
                placeholder={config.subtitlePlaceholder}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
          ) : null}

          {config.showLocation ? (
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                Location
              </label>
              <input
                type="text"
                value={entry.location}
                onChange={(e) =>
                  updateEntry(entry.localId, { location: e.target.value })
                }
                placeholder="City, Country or Remote"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
          ) : null}

          {config.showDates ? (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  Start Date
                </label>
                <input
                  type="text"
                  value={entry.start_date}
                  onChange={(e) =>
                    updateEntry(entry.localId, { start_date: e.target.value })
                  }
                  placeholder="e.g., May 2024"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  End Date
                </label>
                <input
                  type="text"
                  disabled={entry.is_current}
                  value={entry.is_current ? "Present" : entry.end_date}
                  onChange={(e) =>
                    updateEntry(entry.localId, { end_date: e.target.value })
                  }
                  placeholder="Present / 2026"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none disabled:bg-canvas"
                />
              </div>
              <label className="col-span-2 inline-flex items-center gap-2 text-xs text-ink-muted">
                <input
                  type="checkbox"
                  checked={entry.is_current}
                  onChange={(e) =>
                    updateEntry(entry.localId, { is_current: e.target.checked })
                  }
                  className="rounded border-border text-accent focus:ring-accent"
                />
                Currently active here
              </label>
            </div>
          ) : null}

          {config.showAcademicMeta ? (
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                CGPA / Score
              </label>
              <input
                type="text"
                value={entry.gpa_or_score}
                onChange={(e) =>
                  updateEntry(entry.localId, { gpa_or_score: e.target.value })
                }
                placeholder="e.g., 8.9 CGPA"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
          ) : null}

          {config.showYearMeta ? (
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                Year
              </label>
              <input
                type="text"
                value={entry.year_label}
                onChange={(e) =>
                  updateEntry(entry.localId, { year_label: e.target.value })
                }
                placeholder="e.g., 2025"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
          ) : null}

          {config.showProjectLinks ? (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  GitHub URL
                </label>
                <input
                  type="url"
                  value={entry.github_url}
                  onChange={(e) =>
                    updateEntry(entry.localId, { github_url: e.target.value })
                  }
                  placeholder="https://github.com/..."
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  Live Demo URL
                </label>
                <input
                  type="url"
                  value={entry.live_url}
                  onChange={(e) =>
                    updateEntry(entry.localId, { live_url: e.target.value })
                  }
                  placeholder="https://..."
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
              </div>
            </>
          ) : null}
        </div>

        {config.showTags ? (
          <div className="space-y-2">
            <label className="block text-xs font-medium text-ink-muted">
              Skills / Tech Tags (comma separated)
            </label>
            <input
              type="text"
              value={entry.tagsText}
              onChange={(e) =>
                updateEntry(entry.localId, { tagsText: e.target.value })
              }
              placeholder="TypeScript, React, Next.js, PostgreSQL"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
            />
            {parsedTags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {parsedTags.map((tag, tagIdx) => (
                  <motion.span
                    key={`${entry.localId}-tag-${tag}-${tagIdx}`}
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SNAPPY_SPRING}
                    className="rounded-full border border-accent/20 bg-accent-soft/75 px-2.5 py-0.5 text-[11px] font-medium text-accent dark:border-purple-400/25 dark:text-purple-200"
                  >
                    {tag}
                  </motion.span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {config.showBullets ? (
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              Highlights / Bullet Points (one per line)
            </label>
            <textarea
              rows={3}
              value={entry.bulletsText}
              onChange={(e) =>
                updateEntry(entry.localId, { bulletsText: e.target.value })
              }
              placeholder="Built end-to-end authentication flow..."
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs leading-relaxed text-ink focus:border-accent focus:outline-none"
            />
          </div>
        ) : null}
      </motion.div>
    );
  };

  if (authLoading || (Boolean(user) && initializing)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas text-ink">
        <BrandMark size={38} />
        <p className="text-xs font-medium text-ink-muted">
          Preparing your onboarding studio...
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-canvas text-ink">
        <header className="sticky top-0 z-40 h-16 border-b border-border/80 bg-surface/85 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#14141B]/85">
          <div className="mx-auto flex h-full max-w-5xl items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <BrandMark size={30} />
              <span className="font-display text-lg font-bold tracking-tight text-ink">
                Resume Buddy
              </span>
              <span className="hidden text-xs font-medium text-ink-muted sm:inline">
                by SkillBridge
              </span>
            </div>
            <ThemeSwitcher layoutId="onboarding-gate-theme-pill" />
          </div>
        </header>
        <main className="mx-auto flex max-w-md flex-col items-center px-4 py-14">
          <div className="mb-6 text-center">
            <h1 className="font-display text-2xl font-bold text-ink">
              Sign in to build your profile
            </h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              Sign in with Google, Email, or try in Guest mode to set up your
              permanent resume foundation.
            </p>
          </div>
          <div className="w-full">
            <AuthCard />
          </div>
        </main>
      </div>
    );
  }

  const workEntries = entries.filter(
    (e) => e.item_type === "experience" || e.item_type === "project"
  );
  const credentialEntries = entries.filter(
    (e) =>
      e.item_type === "education" ||
      e.item_type === "skill" ||
      e.item_type === "certification" ||
      e.item_type === "achievement"
  );

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Distraction-free Studio Header */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-surface/85 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#14141B]/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandMark size={30} />
            <div className="flex items-baseline gap-2">
              <span className="font-display text-base font-bold tracking-tight text-ink sm:text-lg">
                Resume Buddy
              </span>
              <span className="hidden text-xs font-medium text-ink-muted sm:inline">
                by SkillBridge
              </span>
            </div>
          </div>

          {/* 2-Step Animated Progress Pill */}
          <div className="hidden items-center gap-2 rounded-full border border-border bg-canvas px-2 py-1 dark:border-white/[0.08] dark:bg-[#0B0B0F] sm:flex">
            <button
              type="button"
              onClick={() => setStep(1)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                step === 1
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              1. Import or Start
            </button>
            <div className="relative h-1 w-8 overflow-hidden rounded-full bg-border dark:bg-white/15">
              <motion.div
                className="h-full rounded-full bg-accent"
                animate={{ width: step === 2 ? "100%" : "25%" }}
                transition={EDITORIAL_TRANSITION}
              />
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                step === 2
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              2. Review &amp; Live Preview
            </button>
          </div>

          <div className="flex items-center gap-2">
            <ThemeSwitcher layoutId="onboarding-theme-pill" />
            <button
              type="button"
              onClick={handleSkip}
              className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted transition hover:border-ink/30 hover:text-ink dark:border-white/10"
            >
              Skip for now
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <AnimatePresence mode="wait" initial={false}>
          {step === 1 ? (
            <motion.div
              key="onboarding-step-1"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={EDITORIAL_TRANSITION}
              className="mx-auto max-w-2xl space-y-6 py-4"
            >
              <div className="space-y-2.5 text-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft/80 px-3 py-1 text-xs font-semibold text-accent dark:border-purple-400/25 dark:text-purple-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Step 1 of 2 · Permanent Profile Setup
                </span>
                <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                  Hi {firstName}, let&apos;s build your base profile
                </h1>
                <p className="mx-auto max-w-xl text-sm leading-relaxed text-ink-muted">
                  Drop in an existing PDF or Word resume—or paste raw career
                  text—and AI will organize your details for quick editing next
                  to your live resume preview.
                </p>
              </div>

              {extracting ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-6 rounded-3xl border border-accent/25 bg-surface p-8 text-center shadow-[0_16px_48px_-14px_rgba(127,19,236,0.16)]"
                >
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent dark:text-purple-300">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="font-display text-lg font-bold text-ink">
                      Structuring your career foundation
                    </h2>
                    <AnimatePresence mode="wait">
                      <motion.p
                        key={extractStage}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={EDITORIAL_TRANSITION}
                        className="text-sm font-medium text-accent dark:text-purple-300"
                      >
                        {EXTRACTION_STAGES[extractStage]}
                      </motion.p>
                    </AnimatePresence>
                  </div>
                  <div className="mx-auto max-w-xs space-y-2 text-left">
                    {EXTRACTION_STAGES.map((label, idx) => (
                      <div
                        key={label}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-colors ${
                          idx <= extractStage
                            ? "bg-accent-soft/60 font-semibold text-ink"
                            : "text-ink-muted"
                        }`}
                      >
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            idx <= extractStage
                              ? "text-accent dark:text-purple-300"
                              : "text-border dark:text-white/20"
                          }`}
                        />
                        <span>{label}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <div className="space-y-5 rounded-3xl border border-border bg-surface p-5 shadow-[0_16px_44px_-14px_rgba(20,20,19,0.08)] sm:p-7">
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
                    recommendedPasteBadge
                    rows={8}
                    layoutIdPrefix="onboarding-import"
                    pasteLabel="Paste your resume, LinkedIn text, or career highlights"
                  />

                  <div className="flex flex-col items-stretch justify-between gap-3 border-t border-border/80 pt-4 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-ink-muted transition hover:text-accent dark:hover:text-purple-300"
                    >
                      <span>Don&apos;t have a resume handy? Fill in manually</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>

                    <motion.button
                      type="button"
                      onClick={handleAutoFillFromResume}
                      disabled={!autoFillReady || extracting}
                      whileHover={!autoFillReady || extracting ? undefined : { y: -1 }}
                      whileTap={!autoFillReady || extracting ? undefined : { scale: 0.99 }}
                      transition={SNAPPY_SPRING}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-accent/20 transition-colors hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Wand2 className="h-4 w-4" />
                      <span>Extract &amp; Auto-Fill Profile</span>
                    </motion.button>
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.form
              key="onboarding-step-2"
              onSubmit={handleSubmit}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={EDITORIAL_TRANSITION}
              className="space-y-6 pb-36 sm:pb-24"
            >
              {/* Step 2 Header + Profile Readiness Meter */}
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-2xs sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent dark:text-purple-300">
                      Step 2 of 2
                    </span>
                    {autofilledFromAccount ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <UserCheck className="h-3.5 w-3.5" />
                        Name &amp; email pre-filled from account
                      </span>
                    ) : null}
                  </div>
                  <h1 className="font-display text-xl font-bold text-ink sm:text-2xl">
                    Review your profile &amp; live Main Resume preview
                  </h1>
                </div>

                <div className="w-full max-w-xs space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-ink-muted">Profile Readiness</span>
                    <span className="tabular-nums text-accent dark:text-purple-300">{readiness}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-canvas ring-1 ring-border">
                    <motion.div
                      className="h-full rounded-full bg-accent"
                      animate={{ width: `${readiness}%` }}
                      transition={EDITORIAL_TRANSITION}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                {/* Left 55%: 4 Smooth Expanding Accordions */}
                <motion.div
                  variants={staggerContainer(0.05)}
                  initial="hidden"
                  animate="visible"
                  className="space-y-3.5 lg:col-span-7"
                >
                  {/* Accordion 1: Basics & Links */}
                  <motion.section
                    variants={staggerItem}
                    className="overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenSection(openSection === "basics" ? "summary" : "basics")
                      }
                      className="flex w-full items-center justify-between px-5 py-4 text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent dark:text-purple-300">
                          <UserRound className="h-4 w-4" />
                        </span>
                        <div>
                          <h2 className="font-display text-sm font-bold text-ink">
                            1. Basics &amp; Links
                          </h2>
                          <p className="text-xs text-ink-muted">
                            {fullName.trim() || "Name, contact details, GitHub & LinkedIn"}
                          </p>
                        </div>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 text-ink-muted transition-transform ${
                          openSection === "basics" ? "rotate-180 text-accent dark:text-purple-300" : ""
                        }`}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {openSection === "basics" ? (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={EDITORIAL_TRANSITION}
                          className="overflow-hidden border-t border-border/80"
                        >
                          <div className="grid grid-cols-1 gap-3.5 p-5 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-xs font-medium text-ink-muted">
                                Full Name *
                              </label>
                              <input
                                type="text"
                                required
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="e.g., Vinay Kumar"
                                className="w-full rounded-xl border border-border bg-canvas/40 px-3.5 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15 dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400 dark:focus:bg-[#0B0B0F]"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-medium text-ink-muted">
                                Email Address
                              </label>
                              <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@example.com"
                                className="w-full rounded-xl border border-border bg-canvas/40 px-3.5 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15 dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400 dark:focus:bg-[#0B0B0F]"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-medium text-ink-muted">
                                Phone Number
                              </label>
                              <input
                                type="text"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="+91 98765 43210"
                                className="w-full rounded-xl border border-border bg-canvas/40 px-3.5 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400 dark:focus:bg-[#0B0B0F]"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-medium text-ink-muted">
                                Location
                              </label>
                              <input
                                type="text"
                                value={location}
                                onChange={(e) => setLocation(e.target.value)}
                                placeholder="Bengaluru, India"
                                className="w-full rounded-xl border border-border bg-canvas/40 px-3.5 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400 dark:focus:bg-[#0B0B0F]"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-medium text-ink-muted">
                                GitHub URL
                              </label>
                              <input
                                type="url"
                                value={githubUrl}
                                onChange={(e) => setGithubUrl(e.target.value)}
                                placeholder="https://github.com/username"
                                className="w-full rounded-xl border border-border bg-canvas/40 px-3.5 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400 dark:focus:bg-[#0B0B0F]"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-medium text-ink-muted">
                                LinkedIn URL
                              </label>
                              <input
                                type="url"
                                value={linkedinUrl}
                                onChange={(e) => setLinkedinUrl(e.target.value)}
                                placeholder="https://linkedin.com/in/username"
                                className="w-full rounded-xl border border-border bg-canvas/40 px-3.5 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400 dark:focus:bg-[#0B0B0F]"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="mb-1 block text-xs font-medium text-ink-muted">
                                Portfolio / Personal Website
                              </label>
                              <input
                                type="url"
                                value={portfolioUrl}
                                onChange={(e) => setPortfolioUrl(e.target.value)}
                                placeholder="https://yourportfolio.dev"
                                className="w-full rounded-xl border border-border bg-canvas/40 px-3.5 py-2 text-sm text-ink focus:border-accent focus:bg-surface focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400 dark:focus:bg-[#0B0B0F]"
                              />
                            </div>
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </motion.section>

                  {/* Accordion 2: Professional Summary & Languages */}
                  <motion.section
                    variants={staggerItem}
                    className="overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenSection(openSection === "summary" ? "work" : "summary")
                      }
                      className="flex w-full items-center justify-between px-5 py-4 text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent dark:text-purple-300">
                          <FileText className="h-4 w-4" />
                        </span>
                        <div>
                          <h2 className="font-display text-sm font-bold text-ink">
                            2. Professional Summary &amp; Languages
                          </h2>
                          <p className="text-xs text-ink-muted">
                            {summary.trim()
                              ? `${summary.trim().slice(0, 56)}${summary.trim().length > 56 ? "..." : ""}`
                              : "Concise headline pitch + spoken languages"}
                          </p>
                        </div>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 text-ink-muted transition-transform ${
                          openSection === "summary" ? "rotate-180 text-accent dark:text-purple-300" : ""
                        }`}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {openSection === "summary" ? (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={EDITORIAL_TRANSITION}
                          className="overflow-hidden border-t border-border/80"
                        >
                          <div className="space-y-4 p-5">
                            <div>
                              <label className="mb-1 block text-xs font-medium text-ink-muted">
                                Professional Summary
                              </label>
                              <textarea
                                rows={3}
                                value={summary}
                                onChange={(e) => setSummary(e.target.value)}
                                placeholder="Full-stack developer building reliable web and AI applications with clean user experiences..."
                                className="w-full rounded-xl border border-border bg-canvas/40 px-3.5 py-2.5 text-sm leading-relaxed text-ink focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15 dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400 dark:focus:bg-[#0B0B0F]"
                              />
                            </div>

                            <div className="space-y-2 border-t border-border/80 pt-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-ink-muted">
                                  Spoken Languages
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLanguages((prev) => [
                                      ...prev,
                                      { name: "", proficiency: "Fluent" },
                                    ])
                                  }
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline dark:text-purple-300"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  Add Language
                                </button>
                              </div>
                              {languages.length > 0 ? (
                                <div className="space-y-2">
                                  {languages.map((lang, idx) => (
                                    <div key={idx} className="flex items-center gap-2">
                                      <input
                                        type="text"
                                        value={lang.name}
                                        onChange={(e) =>
                                          setLanguages((prev) =>
                                            prev.map((l, i) =>
                                              i === idx
                                                ? { ...l, name: e.target.value }
                                                : l
                                            )
                                          )
                                        }
                                        placeholder="English"
                                        className="flex-1 rounded-xl border border-border bg-canvas/40 px-3 py-1.5 text-xs text-ink"
                                      />
                                      <input
                                        type="text"
                                        value={lang.proficiency}
                                        onChange={(e) =>
                                          setLanguages((prev) =>
                                            prev.map((l, i) =>
                                              i === idx
                                                ? {
                                                    ...l,
                                                    proficiency: e.target.value,
                                                  }
                                                : l
                                            )
                                          )
                                        }
                                        placeholder="Fluent"
                                        className="w-32 rounded-xl border border-border bg-canvas/40 px-3 py-1.5 text-xs text-ink"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setLanguages((prev) =>
                                            prev.filter((_, i) => i !== idx)
                                          )
                                        }
                                        className="rounded-lg p-1.5 text-ink-muted hover:text-rose-600 dark:hover:text-rose-300"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </motion.section>

                  {/* Accordion 3: Projects & Experience */}
                  <motion.section
                    variants={staggerItem}
                    className="overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenSection(
                          openSection === "work" ? "credentials" : "work"
                        )
                      }
                      className="flex w-full items-center justify-between px-5 py-4 text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent dark:text-purple-300">
                          <Briefcase className="h-4 w-4" />
                        </span>
                        <div>
                          <h2 className="font-display text-sm font-bold text-ink">
                            3. Projects &amp; Work Experience ({workEntries.length})
                          </h2>
                          <p className="text-xs text-ink-muted">
                            Roles, internships, side projects, and impact highlights
                          </p>
                        </div>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 text-ink-muted transition-transform ${
                          openSection === "work" ? "rotate-180 text-accent dark:text-purple-300" : ""
                        }`}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {openSection === "work" ? (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={EDITORIAL_TRANSITION}
                          className="overflow-hidden border-t border-border/80"
                        >
                          <div className="space-y-4 p-5">
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => addEntry("experience")}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent-soft/60 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent-soft dark:border-purple-400/30 dark:text-purple-300 dark:hover:bg-purple-500/25"
                              >
                                <Briefcase className="h-3.5 w-3.5" />
                                Add Experience
                              </button>
                              <button
                                type="button"
                                onClick={() => addEntry("project")}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent-soft/60 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent-soft dark:border-purple-400/30 dark:text-purple-300 dark:hover:bg-purple-500/25"
                              >
                                <FolderGit2 className="h-3.5 w-3.5" />
                                Add Project
                              </button>
                            </div>

                            {workEntries.length === 0 ? (
                              <p className="rounded-xl border border-dashed border-border bg-canvas/40 px-4 py-4 text-xs text-ink-muted">
                                No work experience or projects yet. Add one above so AI
                                has concrete bullets to tailor.
                              </p>
                            ) : (
                              <div className="space-y-3">
                                {workEntries.map((entry, idx) =>
                                  renderEntryCard(entry, idx)
                                )}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </motion.section>

                  {/* Accordion 4: Education, Skills & Certifications */}
                  <motion.section
                    variants={staggerItem}
                    className="overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenSection(
                          openSection === "credentials" ? "basics" : "credentials"
                        )
                      }
                      className="flex w-full items-center justify-between px-5 py-4 text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent dark:text-purple-300">
                          <GraduationCap className="h-4 w-4" />
                        </span>
                        <div>
                          <h2 className="font-display text-sm font-bold text-ink">
                            4. Education, Skills &amp; Certifications (
                            {credentialEntries.length})
                          </h2>
                          <p className="text-xs text-ink-muted">
                            Degrees, skill groups, certifications, and awards
                          </p>
                        </div>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 text-ink-muted transition-transform ${
                          openSection === "credentials"
                            ? "rotate-180 text-accent dark:text-purple-300"
                            : ""
                        }`}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {openSection === "credentials" ? (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={EDITORIAL_TRANSITION}
                          className="overflow-hidden border-t border-border/80"
                        >
                          <div className="space-y-4 p-5">
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => addEntry("education")}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent-soft/60 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent-soft dark:border-purple-400/30 dark:text-purple-300 dark:hover:bg-purple-500/25"
                              >
                                <GraduationCap className="h-3.5 w-3.5" />
                                Add Education
                              </button>
                              <button
                                type="button"
                                onClick={() => addEntry("skill")}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent-soft/60 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent-soft dark:border-purple-400/30 dark:text-purple-300 dark:hover:bg-purple-500/25"
                              >
                                <Wrench className="h-3.5 w-3.5" />
                                Add Skill Group
                              </button>
                              <button
                                type="button"
                                onClick={() => addEntry("certification")}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent/40 hover:text-accent dark:border-white/10 dark:bg-[#0B0B0F] dark:hover:border-purple-400/45 dark:hover:text-purple-300"
                              >
                                <Award className="h-3.5 w-3.5" />
                                Add Certification
                              </button>
                              <button
                                type="button"
                                onClick={() => addEntry("achievement")}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent/40 hover:text-accent dark:border-white/10 dark:bg-[#0B0B0F] dark:hover:border-purple-400/45 dark:hover:text-purple-300"
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                Add Achievement
                              </button>
                            </div>

                            {credentialEntries.length === 0 ? (
                              <p className="rounded-xl border border-dashed border-border bg-canvas/40 px-4 py-4 text-xs text-ink-muted">
                                Add your education and skill groups above so
                                every tailored resume stays grounded in your real
                                background.
                              </p>
                            ) : (
                              <div className="space-y-3">
                                {credentialEntries.map((entry, idx) =>
                                  renderEntryCard(entry, idx)
                                )}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </motion.section>
                </motion.div>

                {/* Right 45%: Sticky Live Scaled A4 Preview Desk */}
                <aside className="lg:sticky lg:top-24 lg:col-span-5">
                  <div className="studio-desk-bg space-y-3 rounded-3xl border border-border p-4 shadow-sm sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-accent dark:text-purple-300">
                          Live Main Resume Preview
                        </p>
                        <p className="text-xs text-ink-muted">
                          Updates live as you edit your profile
                        </p>
                      </div>
                      <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink">
                        A4 Sheet
                      </span>
                    </div>

                    <div className="mx-auto max-w-[380px]">
                      <ResumeThumbnail
                        templateId={baseTemplateId}
                        spacingMode="auto"
                        content={livePreviewContent}
                      />
                    </div>
                  </div>
                </aside>
              </div>

              {/* Sticky Bottom Action Bar */}
              <div
                style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
                className="fixed inset-x-0 bottom-0 z-30 border-t border-border/90 bg-surface/90 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#14141B]/90"
              >
                <div className="mx-auto flex max-w-7xl flex-col items-stretch justify-between gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:gap-3 sm:px-6 sm:py-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink transition hover:border-accent/40 hover:text-accent dark:bg-elevated dark:hover:border-purple-400/45 dark:hover:text-purple-300"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Back to Import</span>
                    </button>

                    <div className="inline-flex rounded-xl border border-border bg-canvas p-1 text-xs font-medium dark:border-white/[0.08] dark:bg-[#0B0B0F] sm:hidden">
                      {TEMPLATE_REGISTRY.map((tpl) => {
                        const active = baseTemplateId === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => setBaseTemplateId(tpl.id)}
                            className={`rounded-lg px-2.5 py-1 transition-colors ${
                              active
                                ? "bg-surface font-semibold text-ink shadow-xs dark:bg-elevated"
                                : "text-ink-muted hover:text-ink"
                            }`}
                          >
                            {tpl.id === "portfolio-v1"
                              ? "Portfolio"
                              : "Classic"}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center sm:gap-3">
                    <div className="hidden rounded-xl border border-border bg-canvas p-1 text-xs font-medium dark:border-white/[0.08] dark:bg-[#0B0B0F] sm:inline-flex">
                      {TEMPLATE_REGISTRY.map((tpl) => {
                        const active = baseTemplateId === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => setBaseTemplateId(tpl.id)}
                            className={`relative z-10 rounded-lg px-3 py-1.5 transition-colors ${
                              active
                                ? "font-semibold text-ink"
                                : "text-ink-muted hover:text-ink"
                            }`}
                          >
                            {active ? (
                              <motion.span
                                layoutId="onboarding-template-pill"
                                transition={SNAPPY_SPRING}
                                className="absolute inset-0 -z-10 rounded-lg bg-surface shadow-xs ring-1 ring-border/70 dark:bg-elevated dark:ring-white/10"
                              />
                            ) : null}
                            {tpl.id === "portfolio-v1"
                              ? "Portfolio 2-Col"
                              : "Classic ATS 1-Col"}
                          </button>
                        );
                      })}
                    </div>

                    <motion.button
                      type="submit"
                      disabled={submitting || extracting}
                      whileHover={submitting || extracting ? undefined : { y: -1 }}
                      whileTap={submitting || extracting ? undefined : { scale: 0.99 }}
                      transition={SNAPPY_SPRING}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-accent/20 transition-colors hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      <span>
                        {submitting
                          ? "Creating Main Resume..."
                          : "Save Profile & Create My Main Resume"}
                      </span>
                      {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
                    </motion.button>
                  </div>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

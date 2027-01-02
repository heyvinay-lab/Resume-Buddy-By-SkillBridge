"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { MasterBankItemInput } from "@/lib/api/client";
import type { MasterBankItem, MasterBankItemType } from "@/types/resume";
import { DeleteConfirmationDialog } from "../ProfileDialogs";
import { ProfileEmptyState } from "../ProfileEmptyState";
import { ProfileEntryCard } from "../ProfileEntryCard";
import { ProfileSectionHeader } from "../ProfileSectionHeader";
import {
  normalizeUrlInput,
  sanitizeEntryBullets,
  validateDateRange,
  validateUrlField,
} from "../profile-sections";

export interface EntryFormDraftState {
  editingId: string | null;
  title: string;
  subtitle: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  employmentType: string;
  roleLabel: string;
  gpaOrScore: string;
  yearLabel: string;
  credentialId: string;
  liveUrl: string;
  githubUrl: string;
  tagsText: string;
  bullets: string[];
}

export function createEmptyEntryDraft(item?: MasterBankItem | null): EntryFormDraftState {
  return {
    editingId: item?.id ?? null,
    title: item?.title ?? "",
    subtitle: item?.subtitle ?? "",
    location: item?.location ?? "",
    startDate: item?.start_date ?? "",
    endDate: item?.end_date ?? "",
    isCurrent: item?.is_current ?? false,
    employmentType:
      typeof item?.metadata.employment_type === "string"
        ? item.metadata.employment_type
        : "",
    roleLabel:
      typeof item?.metadata.role_label === "string" ? item.metadata.role_label : "",
    gpaOrScore: item?.metadata.gpa_or_score ?? "",
    yearLabel: item?.metadata.year_label ?? "",
    credentialId: item?.metadata.credential_id ?? "",
    liveUrl: item?.metadata.live_url ?? "",
    githubUrl: item?.metadata.github_url ?? "",
    tagsText: (item?.tags ?? []).join(", "),
    bullets: item?.bullets.length ? [...item.bullets] : [""],
  };
}

interface SectionConfig {
  heading: string;
  addLabel: string;
  emptyTitle: string;
  emptyHint: string;
  titleLabel: string;
  titlePlaceholder: string;
  subtitleLabel: string;
  subtitlePlaceholder: string;
  startLabel: string;
  startPlaceholder: string;
  endLabel: string;
  endPlaceholder: string;
  currentLabel?: string;
  bulletsLabel: string;
  bulletPlaceholder: string;
  tagsLabel: string;
  tagsPlaceholder: string;
}

const SECTION_CONFIG: Record<Exclude<MasterBankItemType, "skill">, SectionConfig> = {
  education: {
    heading: "Education",
    addLabel: "Add Education",
    emptyTitle: "No education added yet",
    emptyHint: "Add degrees, institutions, graduation years, and optional grades or coursework.",
    titleLabel: "Degree / Field of Study",
    titlePlaceholder: "B.Tech in Computer Science & Engineering…",
    subtitleLabel: "Institution Name",
    subtitlePlaceholder: "University or Institute Name…",
    startLabel: "Start Date",
    startPlaceholder: "2023",
    endLabel: "Graduation Date",
    endPlaceholder: "2027",
    currentLabel: "Currently studying here",
    bulletsLabel: "Relevant Coursework & Details",
    bulletPlaceholder: "Relevant coursework: Data Structures, Operating Systems…",
    tagsLabel: "Focus Areas / Coursework Tags (comma-separated)",
    tagsPlaceholder: "Computer Science, Distributed Systems",
  },
  experience: {
    heading: "Work Experience",
    addLabel: "Add Experience",
    emptyTitle: "No experience added yet",
    emptyHint: "Add an internship, freelance role or professional experience.",
    titleLabel: "Role / Job Title",
    titlePlaceholder: "Software Engineering Intern…",
    subtitleLabel: "Company / Organization",
    subtitlePlaceholder: "Example Company…",
    startLabel: "Start Date",
    startPlaceholder: "May 2026",
    endLabel: "End Date",
    endPlaceholder: "July 2026",
    currentLabel: "Currently working here",
    bulletsLabel: "Responsibilities & Impact",
    bulletPlaceholder: "Describe what you built, maintained, or collaborated on…",
    tagsLabel: "Technologies Used (comma-separated)",
    tagsPlaceholder: "TypeScript, Next.js, PostgreSQL",
  },
  project: {
    heading: "Projects",
    addLabel: "Add Project",
    emptyTitle: "No projects added yet",
    emptyHint: "Document what you built, your role, technologies, and repository or demo URLs.",
    titleLabel: "Project Name",
    titlePlaceholder: "Resume Buddy 2.0…",
    subtitleLabel: "Project Summary / Tagline",
    subtitlePlaceholder: "AI-Assisted Resume & Career Profile Workspace…",
    startLabel: "Start Date",
    startPlaceholder: "2025",
    endLabel: "End Date",
    endPlaceholder: "2026",
    currentLabel: "Actively maintained",
    bulletsLabel: "Key Contributions & Outcomes",
    bulletPlaceholder: "What did you build and what measurable outcome resulted?",
    tagsLabel: "Technologies (comma-separated)",
    tagsPlaceholder: "React, TypeScript, Tailwind CSS, Supabase",
  },
  certification: {
    heading: "Certifications",
    addLabel: "Add Certification",
    emptyTitle: "No certifications added yet",
    emptyHint: "Include certificate title, issuing organization, dates, and credential ID if available.",
    titleLabel: "Certificate Name",
    titlePlaceholder: "AWS Certified Cloud Practitioner…",
    subtitleLabel: "Issuing Organization",
    subtitlePlaceholder: "Amazon Web Services…",
    startLabel: "Issue Date",
    startPlaceholder: "Mar 2026",
    endLabel: "Expiry Date (optional)",
    endPlaceholder: "Mar 2029",
    bulletsLabel: "Credential Details",
    bulletPlaceholder: "Key topics, score, or scope covered…",
    tagsLabel: "Domains / Topics (comma-separated)",
    tagsPlaceholder: "Cloud Architecture, IAM",
  },
  achievement: {
    heading: "Achievements",
    addLabel: "Add Achievement",
    emptyTitle: "No achievements added yet",
    emptyHint: "Document awards, competition rankings, scholarships, or fellowships.",
    titleLabel: "Achievement Title",
    titlePlaceholder: "National Hackathon Finalist…",
    subtitleLabel: "Awarding Body / Event",
    subtitlePlaceholder: "Organizer or Institution…",
    startLabel: "Date / Year",
    startPlaceholder: "2025",
    endLabel: "End Date (optional)",
    endPlaceholder: "",
    bulletsLabel: "Context & Details",
    bulletPlaceholder: "Selected among 120 competing teams…",
    tagsLabel: "Related Areas (comma-separated)",
    tagsPlaceholder: "Systems Design, Accessibility",
  },
  volunteer: {
    heading: "Volunteering",
    addLabel: "Add Volunteering",
    emptyTitle: "No volunteering entries yet",
    emptyHint: "Add mentoring, student club leadership, or community service.",
    titleLabel: "Role / Position",
    titlePlaceholder: "Technical Mentor…",
    subtitleLabel: "Organization / Community",
    subtitlePlaceholder: "Campus Developer Club…",
    startLabel: "Start Date",
    startPlaceholder: "Aug 2024",
    endLabel: "End Date",
    endPlaceholder: "May 2025",
    currentLabel: "Currently active",
    bulletsLabel: "Contributions & Activities",
    bulletPlaceholder: "Led weekly peer code reviews and onboarding workshops…",
    tagsLabel: "Focus Areas (comma-separated)",
    tagsPlaceholder: "Mentorship, Open Source",
  },
  publication: {
    heading: "Publications",
    addLabel: "Add Publication",
    emptyTitle: "No publications added yet",
    emptyHint: "Include title, journal or venue, publication date, and reference link.",
    titleLabel: "Publication Title",
    titlePlaceholder: "Deterministic Layout Engines for Structured Documents…",
    subtitleLabel: "Journal / Publisher / Venue",
    subtitlePlaceholder: "IEEE Access or Engineering Blog…",
    startLabel: "Publication Date",
    startPlaceholder: "Jan 2026",
    endLabel: "Revision Date (optional)",
    endPlaceholder: "",
    bulletsLabel: "Abstract / Key Takeaways",
    bulletPlaceholder: "Concise summary of findings or contribution…",
    tagsLabel: "Keywords (comma-separated)",
    tagsPlaceholder: "Typography, Layout Systems",
  },
};

const EMPLOYMENT_TYPES = [
  "",
  "Internship",
  "Full-time",
  "Part-time",
  "Freelance",
  "Contract",
  "Other",
] as const;

const fieldClass =
  "h-11 w-full rounded-[10px] border border-border bg-surface px-3.5 text-[15px] text-ink placeholder:text-ink-muted/60 transition focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 dark:border-white/[0.1] dark:bg-[#0B0B0F] dark:focus-visible:border-emerald-400";

const labelClass = "mb-1.5 block text-sm font-medium text-ink";

interface RepeatableEntriesSectionProps {
  itemType: Exclude<MasterBankItemType, "skill">;
  items: MasterBankItem[];
  pendingDraft: EntryFormDraftState | null;
  onPendingDraftChange: (draft: EntryFormDraftState | null) => void;
  focusFormSignal: number;
  onCreateEntry: (payload: MasterBankItemInput) => Promise<MasterBankItem | null>;
  onUpdateEntry: (
    id: string,
    updates: Partial<MasterBankItemInput>
  ) => Promise<MasterBankItem | null>;
  onDuplicateEntry: (item: MasterBankItem) => Promise<MasterBankItem | null>;
  onDeleteEntry: (id: string) => Promise<boolean>;
  onReorderEntries: (reordered: MasterBankItem[]) => Promise<void>;
}

export function RepeatableEntriesSection({
  itemType,
  items,
  pendingDraft,
  onPendingDraftChange,
  focusFormSignal,
  onCreateEntry,
  onUpdateEntry,
  onDuplicateEntry,
  onDeleteEntry,
  onReorderEntries,
}: RepeatableEntriesSectionProps) {
  const cfg = SECTION_CONFIG[itemType];
  const sectionItems = useMemo(
    () =>
      items
        .filter((item) => item.item_type === itemType)
        .sort((a, b) => a.sort_order - b.sort_order),
    [items, itemType]
  );

  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [formError, setFormError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<"title" | "date" | "liveUrl" | "githubUrl" | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MasterBankItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const startDateInputRef = useRef<HTMLInputElement>(null);
  const endDateInputRef = useRef<HTMLInputElement>(null);
  const liveUrlInputRef = useRef<HTMLInputElement>(null);
  const githubUrlInputRef = useRef<HTMLInputElement>(null);

  const clearErrorState = () => {
    setFormError(null);
    setErrorField(null);
  };

  const openNewEditor = () => {
    onPendingDraftChange(createEmptyEntryDraft(null));
    clearErrorState();
    requestAnimationFrame(() => titleInputRef.current?.focus());
  };

  useEffect(() => {
    if (focusFormSignal > 0 && pendingDraft) {
      requestAnimationFrame(() => titleInputRef.current?.focus());
    }
  }, [focusFormSignal, pendingDraft]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmitForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingDraft) return;

    if (!pendingDraft.title.trim()) {
      setFormError(`${cfg.titleLabel} is required.`);
      setErrorField("title");
      titleInputRef.current?.focus();
      return;
    }

    const dateErr = validateDateRange(
      pendingDraft.startDate,
      pendingDraft.endDate,
      pendingDraft.isCurrent
    );
    if (dateErr) {
      setFormError(dateErr);
      setErrorField("date");
      (pendingDraft.isCurrent ? startDateInputRef : endDateInputRef).current?.focus();
      return;
    }

    const liveUrlErr = validateUrlField(pendingDraft.liveUrl);
    if (liveUrlErr) {
      setFormError(liveUrlErr);
      setErrorField("liveUrl");
      liveUrlInputRef.current?.focus();
      return;
    }
    const githubUrlErr = validateUrlField(pendingDraft.githubUrl);
    if (githubUrlErr) {
      setFormError(githubUrlErr);
      setErrorField("githubUrl");
      githubUrlInputRef.current?.focus();
      return;
    }

    clearErrorState();
    setSavingForm(true);

    const bullets = sanitizeEntryBullets(pendingDraft.bullets);
    const tags = Array.from(
      new Set(
        pendingDraft.tagsText
          .split(",")
          .map((t) => t.trim())
          .filter((t) => t.length > 0)
      )
    );

    const existingItem = pendingDraft.editingId
      ? sectionItems.find((item) => item.id === pendingDraft.editingId)
      : undefined;

    const nextMetadata: Record<string, unknown> = {
      ...(existingItem?.metadata ?? {}),
    };

    if (pendingDraft.liveUrl.trim()) {
      nextMetadata.live_url = normalizeUrlInput(pendingDraft.liveUrl);
    } else {
      delete nextMetadata.live_url;
    }
    if (pendingDraft.githubUrl.trim()) {
      nextMetadata.github_url = normalizeUrlInput(pendingDraft.githubUrl);
    } else {
      delete nextMetadata.github_url;
    }
    if (pendingDraft.gpaOrScore.trim()) {
      nextMetadata.gpa_or_score = pendingDraft.gpaOrScore.trim();
    } else {
      delete nextMetadata.gpa_or_score;
    }
    if (pendingDraft.yearLabel.trim()) {
      nextMetadata.year_label = pendingDraft.yearLabel.trim();
    } else {
      delete nextMetadata.year_label;
    }
    if (pendingDraft.credentialId.trim()) {
      nextMetadata.credential_id = pendingDraft.credentialId.trim();
    } else {
      delete nextMetadata.credential_id;
    }
    if (pendingDraft.employmentType.trim()) {
      nextMetadata.employment_type = pendingDraft.employmentType.trim();
    } else {
      delete nextMetadata.employment_type;
    }
    if (pendingDraft.roleLabel.trim()) {
      nextMetadata.role_label = pendingDraft.roleLabel.trim();
    } else {
      delete nextMetadata.role_label;
    }

    const payload: MasterBankItemInput = {
      item_type: itemType,
      title: pendingDraft.title.trim(),
      subtitle: pendingDraft.subtitle.trim() || null,
      location: pendingDraft.location.trim() || null,
      start_date: pendingDraft.startDate.trim() || null,
      end_date: pendingDraft.isCurrent ? null : pendingDraft.endDate.trim() || null,
      is_current: pendingDraft.isCurrent,
      bullets,
      tags,
      metadata: nextMetadata,
      sort_order: existingItem?.sort_order ?? sectionItems.length,
    };

    const result = pendingDraft.editingId
      ? await onUpdateEntry(pendingDraft.editingId, payload)
      : await onCreateEntry(payload);

    setSavingForm(false);
    if (result) {
      onPendingDraftChange(null);
      if (bullets.length > 0) {
        setExpandedIds((prev) => new Set(prev).add(result.id));
      }
    }
  };

  const moveEntry = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sectionItems.length) return;
    const reordered = [...sectionItems];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    await onReorderEntries(reordered);
  };

  const updateBullet = (bIdx: number, val: string) => {
    if (!pendingDraft) return;
    onPendingDraftChange({
      ...pendingDraft,
      bullets: pendingDraft.bullets.map((b, i) => (i === bIdx ? val : b)),
    });
  };

  const moveBullet = (bIdx: number, dir: -1 | 1) => {
    if (!pendingDraft) return;
    const nextIdx = bIdx + dir;
    if (nextIdx < 0 || nextIdx >= pendingDraft.bullets.length) return;
    const nextBullets = [...pendingDraft.bullets];
    const [moved] = nextBullets.splice(bIdx, 1);
    nextBullets.splice(nextIdx, 0, moved);
    onPendingDraftChange({ ...pendingDraft, bullets: nextBullets });
  };

  const removeBullet = (bIdx: number) => {
    if (!pendingDraft) return;
    const next = pendingDraft.bullets.filter((_, i) => i !== bIdx);
    onPendingDraftChange({ ...pendingDraft, bullets: next.length ? next : [""] });
  };

  const addBullet = () => {
    if (!pendingDraft || pendingDraft.bullets.length >= 20) return;
    onPendingDraftChange({ ...pendingDraft, bullets: [...pendingDraft.bullets, ""] });
  };

  const showHeaderAction = sectionItems.length > 0 && !pendingDraft;

  return (
    <section
      aria-labelledby={`section-${itemType}-heading`}
      className="rounded-2xl border border-border/80 bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08]"
    >
      <ProfileSectionHeader
        headingId={`section-${itemType}-heading`}
        title={cfg.heading}
        count={sectionItems.length}
        action={
          showHeaderAction ? (
            <button
              type="button"
              onClick={openNewEditor}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink shadow-2xs transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Plus aria-hidden="true" className="size-3.5" />
              <span>{cfg.addLabel}</span>
            </button>
          ) : undefined
        }
      />

      {pendingDraft ? (
        <form
          onSubmit={handleSubmitForm}
          className="mb-5 rounded-xl border border-accent/35 bg-canvas/55 p-4 sm:p-5 dark:border-emerald-400/30 dark:bg-white/[0.02]"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-ink">
              {pendingDraft.editingId ? `Edit ${cfg.heading} Entry` : cfg.addLabel}
            </h3>
            <span className="text-xs font-medium text-ink-muted">
              Draft preserved if you switch sections
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`entry-title-${itemType}`} className={labelClass}>
                {cfg.titleLabel} *
              </label>
              <input
                ref={titleInputRef}
                id={`entry-title-${itemType}`}
                type="text"
                required
                maxLength={240}
                value={pendingDraft.title}
                onChange={(e) => {
                  onPendingDraftChange({ ...pendingDraft, title: e.target.value });
                  if (formError) setFormError(null);
                }}
                placeholder={cfg.titlePlaceholder}
                className={fieldClass}
              />
            </div>

            <div>
              <label htmlFor={`entry-subtitle-${itemType}`} className={labelClass}>
                {cfg.subtitleLabel}
              </label>
              <input
                id={`entry-subtitle-${itemType}`}
                type="text"
                maxLength={240}
                value={pendingDraft.subtitle}
                onChange={(e) =>
                  onPendingDraftChange({ ...pendingDraft, subtitle: e.target.value })
                }
                placeholder={cfg.subtitlePlaceholder}
                className={fieldClass}
              />
            </div>

            {itemType === "experience" ? (
              <div>
                <label htmlFor={`entry-emp-type-${itemType}`} className={labelClass}>
                  Employment Type
                </label>
                <select
                  id={`entry-emp-type-${itemType}`}
                  value={pendingDraft.employmentType}
                  onChange={(e) =>
                    onPendingDraftChange({
                      ...pendingDraft,
                      employmentType: e.target.value,
                    })
                  }
                  className={`${fieldClass} dark:[color-scheme:dark]`}
                >
                  <option value="">Select type…</option>
                  {EMPLOYMENT_TYPES.filter(Boolean).map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {itemType === "project" ? (
              <div>
                <label htmlFor={`entry-proj-role-${itemType}`} className={labelClass}>
                  Your Role
                </label>
                <input
                  id={`entry-proj-role-${itemType}`}
                  type="text"
                  maxLength={120}
                  value={pendingDraft.roleLabel}
                  onChange={(e) =>
                    onPendingDraftChange({ ...pendingDraft, roleLabel: e.target.value })
                  }
                  placeholder="Solo Developer, Backend Lead…"
                  className={fieldClass}
                />
              </div>
            ) : null}

            <div>
              <label htmlFor={`entry-location-${itemType}`} className={labelClass}>
                Location (optional)
              </label>
              <input
                id={`entry-location-${itemType}`}
                type="text"
                maxLength={160}
                value={pendingDraft.location}
                onChange={(e) =>
                  onPendingDraftChange({ ...pendingDraft, location: e.target.value })
                }
                placeholder="Remote / City, Country…"
                className={fieldClass}
              />
            </div>

            <div>
              <label htmlFor={`entry-start-${itemType}`} className={labelClass}>
                {cfg.startLabel}
              </label>
              <input
                ref={startDateInputRef}
                id={`entry-start-${itemType}`}
                type="text"
                maxLength={60}
                value={pendingDraft.startDate}
                aria-invalid={errorField === "date"}
                aria-describedby={errorField === "date" ? `entry-form-error-${itemType}` : undefined}
                onChange={(e) => {
                  onPendingDraftChange({ ...pendingDraft, startDate: e.target.value });
                  if (formError) clearErrorState();
                }}
                placeholder={cfg.startPlaceholder}
                className={`${fieldClass} ${
                  errorField === "date" ? "border-rose-400 focus-visible:border-rose-500" : ""
                }`}
              />
            </div>

            <div>
              <label htmlFor={`entry-end-${itemType}`} className={labelClass}>
                {cfg.endLabel}
              </label>
              <input
                ref={endDateInputRef}
                id={`entry-end-${itemType}`}
                type="text"
                maxLength={60}
                disabled={pendingDraft.isCurrent}
                value={pendingDraft.isCurrent ? "Present" : pendingDraft.endDate}
                aria-invalid={errorField === "date"}
                aria-describedby={errorField === "date" ? `entry-form-error-${itemType}` : undefined}
                onChange={(e) => {
                  onPendingDraftChange({ ...pendingDraft, endDate: e.target.value });
                  if (formError) clearErrorState();
                }}
                placeholder={cfg.endPlaceholder}
                className={`${fieldClass} disabled:cursor-not-allowed disabled:bg-canvas/70 disabled:text-ink-muted ${
                  errorField === "date" ? "border-rose-400 focus-visible:border-rose-500" : ""
                }`}
              />
            </div>
          </div>

          {cfg.currentLabel ? (
            <label className="mt-3.5 inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={pendingDraft.isCurrent}
                onChange={(e) =>
                  onPendingDraftChange({ ...pendingDraft, isCurrent: e.target.checked })
                }
                className="size-4 accent-accent"
              />
              <span>{cfg.currentLabel}</span>
            </label>
          ) : null}

          {itemType === "education" ? (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="entry-gpa" className={labelClass}>
                  CGPA / GPA / Percentage (optional)
                </label>
                <input
                  id="entry-gpa"
                  type="text"
                  maxLength={120}
                  value={pendingDraft.gpaOrScore}
                  onChange={(e) =>
                    onPendingDraftChange({ ...pendingDraft, gpaOrScore: e.target.value })
                  }
                  placeholder="CGPA: 8.4/10 or 91%…"
                  className={fieldClass}
                />
              </div>
              <div>
                <label htmlFor="entry-year-label" className={labelClass}>
                  Display Timeline Label (optional)
                </label>
                <input
                  id="entry-year-label"
                  type="text"
                  maxLength={80}
                  value={pendingDraft.yearLabel}
                  onChange={(e) =>
                    onPendingDraftChange({ ...pendingDraft, yearLabel: e.target.value })
                  }
                  placeholder="Expected Graduation: 2027…"
                  className={fieldClass}
                />
              </div>
            </div>
          ) : null}

          {itemType === "certification" ? (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="entry-cred-id" className={labelClass}>
                  Credential ID (optional)
                </label>
                <input
                  id="entry-cred-id"
                  type="text"
                  maxLength={120}
                  value={pendingDraft.credentialId}
                  onChange={(e) =>
                    onPendingDraftChange({ ...pendingDraft, credentialId: e.target.value })
                  }
                  placeholder="CERT-2026-1024…"
                  className={fieldClass}
                />
              </div>
              <div>
                <label htmlFor="entry-cred-url" className={labelClass}>
                  Credential URL (optional)
                </label>
                <input
                  ref={liveUrlInputRef}
                  id="entry-cred-url"
                  type="text"
                  inputMode="url"
                  spellCheck={false}
                  maxLength={500}
                  value={pendingDraft.liveUrl}
                  aria-invalid={errorField === "liveUrl"}
                  aria-describedby={errorField === "liveUrl" ? `entry-form-error-${itemType}` : undefined}
                  onChange={(e) => {
                    onPendingDraftChange({ ...pendingDraft, liveUrl: e.target.value });
                    if (formError) clearErrorState();
                  }}
                  placeholder="https://…"
                  className={`${fieldClass} ${
                    errorField === "liveUrl" ? "border-rose-400 focus-visible:border-rose-500" : ""
                  }`}
                />
              </div>
            </div>
          ) : null}

          {itemType === "project" ? (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="entry-proj-github" className={labelClass}>
                  GitHub Repository URL (optional)
                </label>
                <input
                  ref={githubUrlInputRef}
                  id="entry-proj-github"
                  type="text"
                  inputMode="url"
                  spellCheck={false}
                  maxLength={500}
                  value={pendingDraft.githubUrl}
                  aria-invalid={errorField === "githubUrl"}
                  aria-describedby={errorField === "githubUrl" ? `entry-form-error-${itemType}` : undefined}
                  onChange={(e) => {
                    onPendingDraftChange({ ...pendingDraft, githubUrl: e.target.value });
                    if (formError) clearErrorState();
                  }}
                  placeholder="https://github.com/user/repo…"
                  className={`${fieldClass} ${
                    errorField === "githubUrl" ? "border-rose-400 focus-visible:border-rose-500" : ""
                  }`}
                />
              </div>
              <div>
                <label htmlFor="entry-proj-live" className={labelClass}>
                  Live Demo / Documentation URL (optional)
                </label>
                <input
                  ref={liveUrlInputRef}
                  id="entry-proj-live"
                  type="text"
                  inputMode="url"
                  spellCheck={false}
                  maxLength={500}
                  value={pendingDraft.liveUrl}
                  aria-invalid={errorField === "liveUrl"}
                  aria-describedby={errorField === "liveUrl" ? `entry-form-error-${itemType}` : undefined}
                  onChange={(e) => {
                    onPendingDraftChange({ ...pendingDraft, liveUrl: e.target.value });
                    if (formError) clearErrorState();
                  }}
                  placeholder="https://…"
                  className={`${fieldClass} ${
                    errorField === "liveUrl" ? "border-rose-400 focus-visible:border-rose-500" : ""
                  }`}
                />
              </div>
            </div>
          ) : null}

          {itemType === "publication" || itemType === "achievement" ? (
            <div className="mt-4">
              <label htmlFor={`entry-ref-url-${itemType}`} className={labelClass}>
                Reference / Paper URL (optional)
              </label>
              <input
                ref={liveUrlInputRef}
                id={`entry-ref-url-${itemType}`}
                type="text"
                inputMode="url"
                spellCheck={false}
                maxLength={500}
                value={pendingDraft.liveUrl}
                aria-invalid={errorField === "liveUrl"}
                aria-describedby={errorField === "liveUrl" ? `entry-form-error-${itemType}` : undefined}
                onChange={(e) => {
                  onPendingDraftChange({ ...pendingDraft, liveUrl: e.target.value });
                  if (formError) clearErrorState();
                }}
                placeholder="https://…"
                className={`${fieldClass} ${
                  errorField === "liveUrl" ? "border-rose-400 focus-visible:border-rose-500" : ""
                }`}
              />
            </div>
          ) : null}

          <div className="mt-4">
            <label htmlFor={`entry-tags-${itemType}`} className={labelClass}>
              {cfg.tagsLabel}
            </label>
            <input
              id={`entry-tags-${itemType}`}
              type="text"
              value={pendingDraft.tagsText}
              onChange={(e) =>
                onPendingDraftChange({ ...pendingDraft, tagsText: e.target.value })
              }
              placeholder={cfg.tagsPlaceholder}
              className={fieldClass}
            />
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink">{cfg.bulletsLabel}</span>
              <button
                type="button"
                disabled={pendingDraft.bullets.length >= 20}
                onClick={addBullet}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent disabled:opacity-45 dark:border-white/[0.1]"
              >
                <Plus aria-hidden="true" className="size-3" />
                <span>Add bullet</span>
              </button>
            </div>

            <div className="space-y-2">
              {pendingDraft.bullets.map((bullet, bIdx) => (
                <div key={bIdx} className="flex items-start gap-1.5">
                  <textarea
                    rows={2}
                    maxLength={800}
                    aria-label={`Bullet ${bIdx + 1}`}
                    value={bullet}
                    onChange={(e) => updateBullet(bIdx, e.target.value)}
                    placeholder={cfg.bulletPlaceholder}
                    className="min-h-11 flex-1 rounded-[10px] border border-border bg-surface px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-muted/60 focus-visible:border-accent focus-visible:outline-none dark:border-white/[0.1] dark:bg-[#0B0B0F]"
                  />
                  <div className="flex shrink-0 items-center gap-1 pt-1">
                    <button
                      type="button"
                      disabled={bIdx === 0}
                      aria-label={`Move bullet ${bIdx + 1} up`}
                      onClick={() => moveBullet(bIdx, -1)}
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-35 dark:border-white/[0.1]"
                    >
                      <ArrowUp aria-hidden="true" className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={bIdx === pendingDraft.bullets.length - 1}
                      aria-label={`Move bullet ${bIdx + 1} down`}
                      onClick={() => moveBullet(bIdx, 1)}
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-35 dark:border-white/[0.1]"
                    >
                      <ArrowDown aria-hidden="true" className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete bullet ${bIdx + 1}`}
                      onClick={() => removeBullet(bIdx)}
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-white/[0.1] dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                    >
                      <Trash2 aria-hidden="true" className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {formError ? (
            <p
              id={`entry-form-error-${itemType}`}
              role="alert"
              className="mt-3 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {formError}
            </p>
          ) : null}

          <div className="mt-5 flex justify-end gap-2 border-t border-border/80 pt-4 dark:border-white/[0.08]">
            <button
              type="button"
              disabled={savingForm}
              onClick={() => {
                onPendingDraftChange(null);
                clearErrorState();
              }}
              className="inline-flex h-10 items-center rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink-muted hover:text-ink dark:border-white/[0.1]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingForm}
              className="inline-flex h-10 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink hover:bg-primary-hover disabled:opacity-55"
            >
              {savingForm
                ? "Saving…"
                : pendingDraft.editingId
                  ? "Save Changes"
                  : cfg.addLabel}
            </button>
          </div>
        </form>
      ) : null}

      {sectionItems.length === 0 ? (
        pendingDraft ? null : (
          <ProfileEmptyState
            title={cfg.emptyTitle}
            hint={cfg.emptyHint}
            actionLabel={cfg.addLabel}
            onAction={openNewEditor}
          />
        )
      ) : (
        <div className="space-y-3">
          {sectionItems.map((item, idx) => (
            <ProfileEntryCard
              key={item.id}
              item={item}
              itemType={itemType}
              isExpanded={expandedIds.has(item.id)}
              canMoveUp={idx > 0}
              canMoveDown={idx < sectionItems.length - 1}
              onToggleExpanded={() => toggleExpanded(item.id)}
              onEdit={() => {
                onPendingDraftChange(createEmptyEntryDraft(item));
                setFormError(null);
                requestAnimationFrame(() => titleInputRef.current?.focus());
              }}
              onDuplicate={() => void onDuplicateEntry(item)}
              onMoveUp={() => void moveEntry(idx, -1)}
              onMoveDown={() => void moveEntry(idx, 1)}
              onDelete={() => setDeleteTarget(item)}
            />
          ))}
        </div>
      )}

      <DeleteConfirmationDialog
        open={Boolean(deleteTarget)}
        entryTitle={deleteTarget?.title ?? ""}
        sectionLabel={cfg.heading}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          await onDeleteEntry(deleteTarget.id);
          setDeleting(false);
          setDeleteTarget(null);
        }}
      />
    </section>
  );
}

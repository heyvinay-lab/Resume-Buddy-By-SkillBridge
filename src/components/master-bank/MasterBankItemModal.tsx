"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, X } from "lucide-react";
import type { MasterBankItemInput } from "@/lib/api/client";
import type { MasterBankItem, MasterBankItemType } from "@/types/resume";

interface MasterBankItemModalProps {
  open: boolean;
  defaultType: MasterBankItemType;
  editingItem: MasterBankItem | null;
  onClose: () => void;
  onSubmit: (payload: MasterBankItemInput, editingId?: string) => Promise<void>;
}

const ITEM_TYPE_LABELS: Record<MasterBankItemType, string> = {
  experience: "Experience",
  project: "Project",
  education: "Education",
  skill: "Technical Skill Category",
  certification: "Certification",
  achievement: "Achievement",
  volunteer: "Volunteer experience",
  publication: "Publication",
};

export function MasterBankItemModal({
  open,
  defaultType,
  editingItem,
  onClose,
  onSubmit,
}: MasterBankItemModalProps) {
  const [itemType, setItemType] = useState<MasterBankItemType>(
    editingItem?.item_type ?? defaultType
  );
  const [title, setTitle] = useState(editingItem?.title ?? "");
  const [subtitle, setSubtitle] = useState(editingItem?.subtitle ?? "");
  const [location, setLocation] = useState(editingItem?.location ?? "");
  const [startDate, setStartDate] = useState(editingItem?.start_date ?? "");
  const [endDate, setEndDate] = useState(editingItem?.end_date ?? "");
  const [isCurrent, setIsCurrent] = useState(editingItem?.is_current ?? false);
  const [bulletsText, setBulletsText] = useState(
    (editingItem?.bullets ?? []).join("\n")
  );
  const [tagsText, setTagsText] = useState(
    (editingItem?.tags ?? []).join(", ")
  );
  const [liveUrl, setLiveUrl] = useState(editingItem?.metadata.live_url ?? "");
  const [githubUrl, setGithubUrl] = useState(
    editingItem?.metadata.github_url ?? ""
  );
  const [gpaOrScore, setGpaOrScore] = useState(
    editingItem?.metadata.gpa_or_score ?? ""
  );
  const [yearLabel, setYearLabel] = useState(
    editingItem?.metadata.year_label ?? ""
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSaving(true);
    try {
      const bullets = bulletsText
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      await onSubmit(
        {
          item_type: itemType,
          title: title.trim(),
          subtitle: subtitle.trim() || null,
          location: location.trim() || null,
          start_date: startDate.trim() || null,
          end_date: isCurrent ? null : endDate.trim() || null,
          is_current: isCurrent,
          bullets,
          tags,
          metadata: {
            ...(liveUrl.trim() ? { live_url: liveUrl.trim() } : {}),
            ...(githubUrl.trim() ? { github_url: githubUrl.trim() } : {}),
            ...(gpaOrScore.trim() ? { gpa_or_score: gpaOrScore.trim() } : {}),
            ...(yearLabel.trim() ? { year_label: yearLabel.trim() } : {}),
          },
          sort_order: editingItem?.sort_order ?? 0,
        },
        editingItem?.id
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const titleLabel =
    itemType === "skill"
      ? "Skill Category Name"
      : itemType === "education"
        ? "Degree / Program"
        : itemType === "experience"
          ? "Role / Title"
          : itemType === "project"
            ? "Project Name"
            : "Title";

  const subtitleLabel =
    itemType === "experience"
      ? "Company / Organization"
      : itemType === "education"
        ? "Institute / University"
        : itemType === "certification"
          ? "Issuing Organization"
          : "Subtitle / Tagline";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-border bg-elevated shadow-xl dark:border-white/10">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="font-display text-lg font-bold text-ink">
            {editingItem ? "Edit Profile Entry" : "Add Profile Entry"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-6">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-muted">
              Category
            </label>
            <select
              value={itemType}
              onChange={(e) => setItemType(e.target.value as MasterBankItemType)}
              disabled={Boolean(editingItem)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:bg-canvas dark:border-white/10 dark:bg-[#0B0B0F] dark:disabled:bg-canvas/70 dark:[color-scheme:dark]"
            >
              {(Object.keys(ITEM_TYPE_LABELS) as MasterBankItemType[]).map((key) => (
                <option key={key} value={key}>
                  {ITEM_TYPE_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                {titleLabel} *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  itemType === "skill"
                    ? "Programming Languages"
                    : itemType === "project"
                      ? "Offline Gallery"
                      : "Enter title"
                }
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>

            {itemType !== "skill" ? (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                  {subtitleLabel}
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
              </div>
            ) : null}
          </div>

          {itemType !== "skill" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                  Start Date
                </label>
                <input
                  type="text"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  placeholder="May 2025"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                  End Date
                </label>
                <input
                  type="text"
                  disabled={isCurrent}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  placeholder={isCurrent ? "Present" : "Aug 2025"}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:bg-canvas dark:border-white/10 dark:bg-[#0B0B0F] dark:disabled:bg-canvas/70"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Remote / Chicago"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
              </div>
            </div>
          ) : null}

          {itemType === "experience" || itemType === "education" ? (
            <label className="flex items-center gap-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={isCurrent}
                onChange={(e) => setIsCurrent(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              Currently ongoing (renders &quot;Present&quot;)
            </label>
          ) : null}

          {itemType === "project" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                  Live URL
                </label>
                <input
                  type="url"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder="https://gallery.example.test/"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                  GitHub URL
                </label>
                <input
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/..."
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
              </div>
            </div>
          ) : null}

          {itemType === "education" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                  University / CGPA / Score
                </label>
                <input
                  type="text"
                  value={gpaOrScore}
                  onChange={(e) => setGpaOrScore(e.target.value)}
                  placeholder="Example Technical College • Current CGPA: 6.54/10"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                  Graduation / Year Label
                </label>
                <input
                  type="text"
                  value={yearLabel}
                  onChange={(e) => setYearLabel(e.target.value)}
                  placeholder="Expected Graduation: 2027"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
              </div>
            </div>
          ) : null}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-muted">
              {itemType === "skill"
                ? "Skills (comma-separated) *"
                : "Tags / Tech Stack (comma-separated)"}
            </label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder={
                itemType === "skill"
                  ? "Java, Python, Kotlin, TypeScript"
                  : "Kotlin, Jetpack Compose, Next.js"
              }
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
            />
          </div>

          {itemType !== "skill" ? (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                Bullet Points / Details (one per line)
              </label>
              <textarea
                rows={4}
                value={bulletsText}
                onChange={(e) => setBulletsText(e.target.value)}
                placeholder="Built an offline Android media triage app with Jetpack Compose..."
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm leading-relaxed text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-ink hover:bg-primary-hover disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {editingItem ? "Save Changes" : "Add to Profile"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

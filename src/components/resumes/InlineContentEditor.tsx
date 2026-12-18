"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import type { TailoredResumeContent } from "@/types/resume";

interface InlineContentEditorProps {
  content: TailoredResumeContent;
  saving: boolean;
  onSaveContent: (nextContent: TailoredResumeContent) => Promise<void>;
  onPendingDraftChange?: (nextContent: TailoredResumeContent | null) => void;
}

const BULLET_SECTIONS: ReadonlyArray<{
  key: "experience" | "projects" | "education" | "certifications" | "achievements";
  label: string;
}> = [
  { key: "experience", label: "Experience" },
  { key: "projects", label: "Projects" },
  { key: "education", label: "Education" },
  { key: "certifications", label: "Certifications" },
  { key: "achievements", label: "Achievements" },
];

function buildCleanedContent(
  draft: TailoredResumeContent,
  skillTagsInputs: string[]
): TailoredResumeContent {
  const cleaned = structuredClone(draft);
  cleaned.skills = cleaned.skills.map((cat, idx) => ({
    ...cat,
    tags: (skillTagsInputs[idx] ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0),
  }));
  for (const sec of BULLET_SECTIONS) {
    for (const item of cleaned[sec.key]) {
      item.bullets = item.bullets.map((b) => b.trim()).filter(Boolean);
    }
  }
  return cleaned;
}

export function InlineContentEditor({
  content,
  saving,
  onSaveContent,
  onPendingDraftChange,
}: InlineContentEditorProps) {
  const [draft, setDraft] = useState<TailoredResumeContent>(() =>
    structuredClone(content)
  );
  const [skillTagsInputs, setSkillTagsInputs] = useState<string[]>(() =>
    content.skills.map((cat) => cat.tags.join(", "))
  );

  const commitDraft = (
    updater: (prev: TailoredResumeContent) => TailoredResumeContent
  ) => {
    const next = updater(draft);
    setDraft(next);
    onPendingDraftChange?.(buildCleanedContent(next, skillTagsInputs));
  };

  const updateItemField = (
    section:
      | "experience"
      | "projects"
      | "education"
      | "skills"
      | "certifications"
      | "achievements",
    itemIdx: number,
    field: "title" | "subtitle",
    value: string
  ) => {
    commitDraft((prev) => {
      const next = structuredClone(prev);
      if (field === "title") {
        next[section][itemIdx].title = value;
      } else {
        next[section][itemIdx].subtitle = value || null;
      }
      return next;
    });
  };

  const updateBullet = (
    section:
      | "experience"
      | "projects"
      | "education"
      | "certifications"
      | "achievements",
    itemIdx: number,
    bulletIdx: number,
    value: string
  ) => {
    commitDraft((prev) => {
      const next = structuredClone(prev);
      next[section][itemIdx].bullets[bulletIdx] = value;
      return next;
    });
  };

  const addBullet = (
    section:
      | "experience"
      | "projects"
      | "education"
      | "certifications"
      | "achievements",
    itemIdx: number
  ) => {
    commitDraft((prev) => {
      const next = structuredClone(prev);
      next[section][itemIdx].bullets.push("");
      return next;
    });
  };

  const removeBullet = (
    section:
      | "experience"
      | "projects"
      | "education"
      | "certifications"
      | "achievements",
    itemIdx: number,
    bulletIdx: number
  ) => {
    commitDraft((prev) => {
      const next = structuredClone(prev);
      next[section][itemIdx].bullets.splice(bulletIdx, 1);
      return next;
    });
  };

  const updateSkillTagsText = (itemIdx: number, tagsCsv: string) => {
    const nextTags = skillTagsInputs.map((val, idx) =>
      idx === itemIdx ? tagsCsv : val
    );
    setSkillTagsInputs(nextTags);
    onPendingDraftChange?.(buildCleanedContent(draft, nextTags));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = buildCleanedContent(draft, skillTagsInputs);
    await onSaveContent(cleaned);
    onPendingDraftChange?.(null);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2 rounded-xl border border-border bg-canvas p-3.5 dark:bg-[#0B0B0F]">
        <p className="text-xs font-medium text-ink-muted">
          Header Contact &amp; QR Link
        </p>
        <input
          type="text"
          value={draft.contact.full_name}
          onChange={(e) => {
            const val = e.target.value;
            commitDraft((prev) => ({
              ...prev,
              contact: { ...prev.contact, full_name: val },
            }));
          }}
          placeholder="Full Name"
          className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none dark:border-white/10"
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={draft.contact.location ?? ""}
            onChange={(e) => {
              const val = e.target.value || null;
              commitDraft((prev) => ({
                ...prev,
                contact: { ...prev.contact, location: val },
              }));
            }}
            placeholder="Location"
            className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10"
          />
          <input
            type="text"
            value={draft.contact.phone ?? ""}
            onChange={(e) => {
              const val = e.target.value || null;
              commitDraft((prev) => ({
                ...prev,
                contact: { ...prev.contact, phone: val },
              }));
            }}
            placeholder="Phone"
            className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10"
          />
        </div>
        <input
          type="url"
          value={draft.qr_target_url ?? ""}
          onChange={(e) => {
            const val = e.target.value || null;
            commitDraft((prev) => ({
              ...prev,
              qr_target_url: val,
            }));
          }}
          placeholder="QR Code Target URL"
          className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-ink-muted">
          Summary
        </label>
        <textarea
          rows={4}
          value={draft.summary}
          onChange={(e) => {
            const val = e.target.value;
            commitDraft((prev) => ({ ...prev, summary: val }));
          }}
          className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs leading-relaxed text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
        />
      </div>

      {/* Technical Skills Tags Editor */}
      {draft.skills.length > 0 ? (
        <div className="space-y-2.5">
          <p className="text-xs font-medium text-ink-muted">
            Technical Skills
          </p>
          {draft.skills.map((skillCat, idx) => (
            <div
              key={skillCat.id}
              className="space-y-2 rounded-xl border border-border bg-surface p-3 dark:bg-[#111118]"
            >
              <input
                type="text"
                value={skillCat.title}
                onChange={(e) =>
                  updateItemField("skills", idx, "title", e.target.value)
                }
                className="w-full rounded-lg border border-border bg-canvas/40 px-2.5 py-1 text-xs font-bold text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
              <input
                type="text"
                value={skillTagsInputs[idx] ?? ""}
                onChange={(e) => updateSkillTagsText(idx, e.target.value)}
                placeholder="Comma-separated skills"
                className="w-full rounded-lg border border-border bg-canvas/40 px-2.5 py-1 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
          ))}
        </div>
      ) : null}

      {BULLET_SECTIONS.map((sec) =>
        draft[sec.key].length > 0 ? (
          <div key={sec.key} className="space-y-2.5">
            <p className="text-xs font-medium text-ink-muted">
              {sec.label}
            </p>
            {draft[sec.key].map((item, itemIdx) => (
              <div
                key={item.id}
                className="space-y-2 rounded-xl border border-border bg-surface p-3 dark:bg-[#111118]"
              >
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) =>
                    updateItemField(sec.key, itemIdx, "title", e.target.value)
                  }
                  className="w-full rounded-lg border border-border bg-canvas/40 px-2.5 py-1 text-xs font-bold text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
                {item.bullets.map((bullet, bIdx) => (
                  <div key={bIdx} className="flex items-start gap-1.5">
                    <textarea
                      rows={2}
                      value={bullet}
                      onChange={(e) =>
                        updateBullet(sec.key, itemIdx, bIdx, e.target.value)
                      }
                      className="flex-1 rounded-lg border border-border bg-canvas/40 px-2.5 py-1.5 text-xs leading-snug text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                    />
                    <button
                      type="button"
                      onClick={() => removeBullet(sec.key, itemIdx, bIdx)}
                      aria-label="Trim bullet"
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => addBullet(sec.key, itemIdx)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline dark:text-emerald-300"
                >
                  <Plus className="h-3 w-3" />
                  Add bullet
                </button>
              </div>
            ))}
          </div>
        ) : null
      )}

      <div className="flex justify-end pt-1">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-canvas transition hover:opacity-90 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          Apply Manual Edits
        </button>
      </div>
    </form>
  );
}

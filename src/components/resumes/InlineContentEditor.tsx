"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Save, Trash2 } from "lucide-react";
import type { TailoredResumeContent } from "@/types/resume";

interface InlineContentEditorProps {
  content: TailoredResumeContent;
  saving: boolean;
  onSaveContent: (nextContent: TailoredResumeContent) => Promise<void>;
}

export function InlineContentEditor({
  content,
  saving,
  onSaveContent,
}: InlineContentEditorProps) {
  const [draft, setDraft] = useState<TailoredResumeContent>(() =>
    structuredClone(content)
  );

  const updateBullet = (
    section: "experience" | "projects",
    itemIdx: number,
    bulletIdx: number,
    value: string
  ) => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      next[section][itemIdx].bullets[bulletIdx] = value;
      return next;
    });
  };

  const removeBullet = (
    section: "experience" | "projects",
    itemIdx: number,
    bulletIdx: number
  ) => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      next[section][itemIdx].bullets.splice(bulletIdx, 1);
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onSaveContent(draft);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2 rounded-xl border border-border bg-canvas p-3.5">
        <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          Header Contact & QR Link
        </p>
        <input
          type="text"
          value={draft.contact.full_name}
          onChange={(e) =>
            setDraft((prev) => ({
              ...prev,
              contact: { ...prev.contact, full_name: e.target.value },
            }))
          }
          placeholder="Full Name"
          className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink"
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={draft.contact.location ?? ""}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                contact: { ...prev.contact, location: e.target.value || null },
              }))
            }
            placeholder="Location"
            className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
          />
          <input
            type="text"
            value={draft.contact.phone ?? ""}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                contact: { ...prev.contact, phone: e.target.value || null },
              }))
            }
            placeholder="Phone"
            className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
          />
        </div>
        <input
          type="url"
          value={draft.qr_target_url ?? ""}
          onChange={(e) =>
            setDraft((prev) => ({
              ...prev,
              qr_target_url: e.target.value || null,
            }))
          }
          placeholder="QR Code Target URL"
          className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
        />
      </div>

      <div>
        <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          Summary
        </label>
        <textarea
          rows={4}
          value={draft.summary}
          onChange={(e) =>
            setDraft((prev) => ({ ...prev, summary: e.target.value }))
          }
          className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs leading-relaxed text-ink"
        />
      </div>

      {(["experience", "projects"] as const).map((section) =>
        draft[section].length > 0 ? (
          <div key={section} className="space-y-2.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              {section === "experience" ? "Experience Bullets" : "Project Bullets"}
            </p>
            {draft[section].map((item, itemIdx) => (
              <div
                key={item.id}
                className="space-y-2 rounded-xl border border-border bg-surface p-3"
              >
                <p className="text-xs font-bold text-ink">{item.title}</p>
                {item.bullets.map((bullet, bIdx) => (
                  <div key={bIdx} className="flex items-start gap-1.5">
                    <textarea
                      rows={2}
                      value={bullet}
                      onChange={(e) =>
                        updateBullet(section, itemIdx, bIdx, e.target.value)
                      }
                      className="flex-1 rounded-lg border border-border px-2.5 py-1.5 text-xs leading-snug text-ink"
                    />
                    <button
                      type="button"
                      onClick={() => removeBullet(section, itemIdx, bIdx)}
                      aria-label="Trim bullet"
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : null
      )}

      <div className="flex justify-end pt-1">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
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

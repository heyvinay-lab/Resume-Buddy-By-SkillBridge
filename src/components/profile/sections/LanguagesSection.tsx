"use client";

import { Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { ProfileEmptyState } from "../ProfileEmptyState";
import { ProfileSectionHeader } from "../ProfileSectionHeader";
import { safeRandomUuid } from "@/lib/uuid";
import type { ProfileDraft } from "../profile-sections";

interface LanguagesSectionProps {
  draft: ProfileDraft;
  onChange: (updater: (prev: ProfileDraft) => ProfileDraft) => void;
  isDirty: boolean;
  isSaving: boolean;
  focusAddSignal: number;
  onSaveNow: () => void;
  onReset: () => void;
}

const PROFICIENCY_OPTIONS = [
  "Native",
  "Fluent",
  "Professional",
  "Conversational",
  "Basic",
] as const;

const fieldClass =
  "h-11 w-full rounded-[10px] border border-border bg-surface px-3.5 text-[15px] text-ink placeholder:text-ink-muted/60 transition focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 dark:border-white/[0.1] dark:bg-[#0B0B0F] dark:focus-visible:border-emerald-400";

export function LanguagesSection({
  draft,
  onChange,
  isDirty,
  isSaving,
  focusAddSignal,
  onSaveNow,
  onReset,
}: LanguagesSectionProps) {
  const latestLanguageInputRef = useRef<HTMLInputElement>(null);

  const addLanguageRow = () => {
    onChange((prev) => ({
      ...prev,
      languages: [
        ...prev.languages,
        { id: safeRandomUuid(), name: "", proficiency: "Professional" },
      ],
    }));
    requestAnimationFrame(() => latestLanguageInputRef.current?.focus());
  };

  useEffect(() => {
    if (focusAddSignal > 0) {
      requestAnimationFrame(() => latestLanguageInputRef.current?.focus());
    }
  }, [focusAddSignal]);

  const savedCount = draft.languages.filter((entry) => entry.name.trim().length > 0).length;

  return (
    <section
      aria-labelledby="section-languages-heading"
      className="rounded-2xl border border-border/80 bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08]"
    >
      <ProfileSectionHeader
        headingId="section-languages-heading"
        title="Languages"
        count={savedCount}
        action={
          draft.languages.length > 0 ? (
            <button
              type="button"
              disabled={draft.languages.length >= 12}
              onClick={addLanguageRow}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink shadow-2xs transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-45"
            >
              <Plus aria-hidden="true" className="size-3.5" />
              <span>Add Language</span>
            </button>
          ) : undefined
        }
      />

      {draft.languages.length === 0 ? (
        <ProfileEmptyState
          title="No languages added yet"
          hint="Add spoken or written languages and self-selected proficiency levels."
          actionLabel="Add Language"
          onAction={addLanguageRow}
        />
      ) : (
        <div className="max-w-3xl space-y-2.5">
          {draft.languages.map((lang, idx) => {
            const isLast = idx === draft.languages.length - 1;
            const hasPreset = PROFICIENCY_OPTIONS.includes(
              lang.proficiency as (typeof PROFICIENCY_OPTIONS)[number]
            );
            return (
              <div
                key={lang.id ?? `lang-${idx}`}
                className="flex flex-col gap-2.5 rounded-xl border border-border/80 bg-surface p-3 sm:flex-row sm:items-center dark:border-white/[0.08] dark:bg-white/[0.02]"
              >
                <div className="min-w-0 flex-1">
                  <label className="sr-only" htmlFor={`lang-name-${idx}`}>
                    Language {idx + 1}
                  </label>
                  <input
                    ref={isLast ? latestLanguageInputRef : undefined}
                    id={`lang-name-${idx}`}
                    type="text"
                    maxLength={80}
                    value={lang.name}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        languages: prev.languages.map((entry, i) =>
                          i === idx ? { ...entry, name: e.target.value } : entry
                        ),
                      }))
                    }
                    placeholder="Language (e.g., English)…"
                    className={fieldClass}
                  />
                </div>

                <div className="sm:w-52">
                  <label className="sr-only" htmlFor={`lang-prof-${idx}`}>
                    Proficiency {idx + 1}
                  </label>
                  <select
                    id={`lang-prof-${idx}`}
                    value={hasPreset ? lang.proficiency : "Fluent"}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        languages: prev.languages.map((entry, i) =>
                          i === idx ? { ...entry, proficiency: e.target.value } : entry
                        ),
                      }))
                    }
                    className={`${fieldClass} dark:[color-scheme:dark]`}
                  >
                    {PROFICIENCY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                    {!hasPreset && lang.proficiency.trim() ? (
                      <option value={lang.proficiency}>{lang.proficiency}</option>
                    ) : null}
                  </select>
                </div>

                <button
                  type="button"
                  aria-label={`Remove ${lang.name || `language ${idx + 1}`}`}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      languages: prev.languages.filter((_, i) => i !== idx),
                    }))
                  }
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center self-end rounded-xl border border-border bg-surface text-ink-muted transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 sm:self-auto dark:border-white/[0.1] dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {isDirty ? (
        <div className="mt-5 flex max-w-3xl flex-wrap items-center justify-end gap-2.5 border-t border-border/80 pt-4 dark:border-white/[0.08]">
          <button
            type="button"
            disabled={isSaving}
            onClick={onReset}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink-muted transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:border-white/[0.1]"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            <span>Revert</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onSaveNow}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-55"
          >
            <Save aria-hidden="true" className="size-3.5" />
            <span>{isSaving ? "Saving…" : "Save Languages"}</span>
          </button>
        </div>
      ) : null}
    </section>
  );
}

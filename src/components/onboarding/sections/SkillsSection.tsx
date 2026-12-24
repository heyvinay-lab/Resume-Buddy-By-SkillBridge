"use client";

import { Plus, Search, X } from "lucide-react";
import { useMemo, useState, type KeyboardEvent } from "react";
import type { CareerStageId } from "@/features/onboarding/data/careerStages";
import {
  getSuggestedSkills,
  normalizeSkillCanonical,
  searchSkills,
  SKILL_CATEGORY_LABELS,
  SKILL_CATEGORY_OPTIONS,
  type SkillCategoryId,
} from "@/features/onboarding/data/skills";
import {
  createDraftUuid,
  type DraftSkillItem,
} from "@/features/onboarding/schemas/onboardingSchema";

interface SkillsSectionProps {
  skills: DraftSkillItem[];
  targetRole: string;
  careerStage: CareerStageId | null;
  onAddSkill: (skill: DraftSkillItem) => void;
  onUpdateSkillCategory: (id: string, category: SkillCategoryId) => void;
  onRemoveSkill: (id: string) => void;
}

export function SkillsSection({
  skills,
  targetRole,
  careerStage,
  onAddSkill,
  onUpdateSkillCategory,
  onRemoveSkill,
}: SkillsSectionProps) {
  const [query, setQuery] = useState("");
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);

  const existingNames = useMemo(() => skills.map((s) => s.name), [skills]);

  const searchMatches = useMemo(
    () => (query.trim() ? searchSkills(query, existingNames, 8) : []),
    [query, existingNames]
  );

  const suggestedChips = useMemo(
    () =>
      getSuggestedSkills({
        role: targetRole,
        stage: careerStage,
        existing: existingNames,
        limit: 8,
      }),
    [targetRole, careerStage, existingNames]
  );

  const groupedAddedSkills = useMemo(() => {
    const groups: Record<string, DraftSkillItem[]> = {};
    for (const skill of skills) {
      const label =
        skill.customCategoryLabel?.trim() ||
        SKILL_CATEGORY_LABELS[skill.category] ||
        "Other";
      if (!groups[label]) groups[label] = [];
      groups[label].push(skill);
    }
    return Object.entries(groups);
  }, [skills]);

  const addRawSkill = (raw: string) => {
    setDuplicateNotice(null);
    const parts = raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);

    if (parts.length === 0) return;

    const existingLower = new Set(
      skills.map((s) => normalizeSkillCanonical(s.name).canonical.toLowerCase())
    );

    const skippedDuplicates: string[] = [];
    for (const part of parts) {
      const norm = normalizeSkillCanonical(part);
      if (!norm.canonical) continue;
      if (existingLower.has(norm.canonical.toLowerCase())) {
        skippedDuplicates.push(norm.canonical);
        continue;
      }
      existingLower.add(norm.canonical.toLowerCase());
      onAddSkill({
        id: createDraftUuid(),
        name: norm.canonical,
        category: norm.category,
      });
    }

    setQuery("");
    if (skippedDuplicates.length > 0) {
      setDuplicateNotice(`${skippedDuplicates.join(", ")} already added.`);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addRawSkill(query);
    }
  };

  const editingSkill = skills.find((s) => s.id === editingSkillId) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
          />
          <input
            id="onb-skill-input"
            type="text"
            aria-label="Search or add a skill"
            placeholder="Search or type a skill (e.g., JavaScript, SQL, Agile)..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setDuplicateNotice(null);
            }}
            onKeyDown={handleKeyDown}
            className="min-h-[46px] sm:min-h-[48px] w-full rounded-[12px] border border-border bg-canvas pr-3.5 pl-10 text-base sm:text-[15px] text-ink placeholder:text-ink-muted/65 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:border-white/[0.12] dark:bg-[#0B0B0F]"
          />
        </div>
        <button
          type="button"
          onClick={() => addRawSkill(query)}
          disabled={!query.trim()}
          className="inline-flex min-h-[46px] sm:min-h-[48px] items-center gap-1.5 rounded-[12px] bg-primary px-4 text-xs font-semibold text-primary-ink shadow-2xs transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          <span>Add</span>
        </button>
      </div>

      {duplicateNotice ? (
        <p role="status" className="text-xs font-medium text-amber-700 dark:text-amber-300">
          {duplicateNotice}
        </p>
      ) : null}

      {searchMatches.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-ink-muted">Matching skills</p>
          <div className="flex flex-wrap gap-1.5">
            {searchMatches.map((entry) => (
              <button
                key={entry.canonical}
                type="button"
                onClick={() => {
                  onAddSkill({
                    id: createDraftUuid(),
                    name: entry.canonical,
                    category: entry.category,
                  });
                  setQuery("");
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink transition hover:border-accent/45 hover:text-accent dark:border-white/[0.12] dark:bg-elevated dark:hover:text-emerald-300"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
                <span>{entry.canonical}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {groupedAddedSkills.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink">
              Added skills ({skills.length})
            </p>
            <span className="text-[11px] text-ink-muted">
              Click a skill to change category
            </span>
          </div>

          <div className="space-y-2.5">
            {groupedAddedSkills.map(([groupLabel, items]) => (
              <div key={groupLabel} className="space-y-1.5">
                <p className="text-[11px] font-semibold text-ink-muted">{groupLabel}</p>
                <div className="flex flex-wrap gap-1.5">
                  {items.map((item) => {
                    const selected = editingSkillId === item.id;
                    return (
                      <span
                        key={item.id}
                        className={`inline-flex min-h-9 items-center gap-1 rounded-full border pr-1 pl-3 text-xs font-semibold transition-colors ${
                          selected
                            ? "border-accent bg-accent-soft text-accent dark:border-emerald-400 dark:bg-emerald-500/25 dark:text-emerald-100"
                            : "border-accent/35 bg-accent-soft/60 text-accent dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setEditingSkillId((prev) => (prev === item.id ? null : item.id))
                          }
                          aria-label={`Change category for ${item.name}`}
                          className="rounded-md py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                        >
                          {item.name}
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => {
                            if (editingSkillId === item.id) setEditingSkillId(null);
                            onRemoveSkill(item.id);
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-accent/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                        >
                          <X aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {editingSkill ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-canvas/85 px-3 py-2.5 dark:border-white/[0.1] dark:bg-[#0B0B0F]">
              <label
                htmlFor="edit-skill-category"
                className="text-xs font-medium text-ink"
              >
                Category for <span className="font-semibold">{editingSkill.name}</span>:
              </label>
              <select
                id="edit-skill-category"
                value={editingSkill.category}
                onChange={(e) => {
                  onUpdateSkillCategory(
                    editingSkill.id,
                    e.target.value as SkillCategoryId
                  );
                  setEditingSkillId(null);
                }}
                className="min-h-9 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:border-white/15 dark:bg-elevated"
              >
                {SKILL_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      ) : null}

      {suggestedChips.length > 0 ? (
        <div className="space-y-2 rounded-2xl border border-border/80 bg-canvas/60 p-3.5 dark:border-white/[0.08] dark:bg-[#0B0B0F]">
          <p className="text-[11px] font-semibold text-ink-muted">
            {targetRole.trim()
              ? `Suggested for ${targetRole.trim()}`
              : "Suggested skills"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {suggestedChips.map((entry) => (
              <button
                key={entry.canonical}
                type="button"
                onClick={() =>
                  onAddSkill({
                    id: createDraftUuid(),
                    name: entry.canonical,
                    category: entry.category,
                  })
                }
                className="inline-flex min-h-9 items-center gap-1 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink transition hover:border-accent/45 hover:text-accent dark:border-white/[0.12] dark:bg-elevated dark:hover:text-emerald-300"
              >
                <Plus aria-hidden="true" className="h-3 w-3 text-ink-muted" />
                <span>{entry.canonical}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

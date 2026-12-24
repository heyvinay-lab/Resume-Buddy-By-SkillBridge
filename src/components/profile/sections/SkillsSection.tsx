"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { MasterBankItemInput } from "@/lib/api/client";
import type { MasterBankItem } from "@/types/resume";
import { DeleteConfirmationDialog } from "../ProfileDialogs";
import { ProfileEmptyState } from "../ProfileEmptyState";
import { ProfileSectionHeader } from "../ProfileSectionHeader";
import { countTechnicalSkills, normalizeSkillName } from "../profile-sections";

interface SkillsSectionProps {
  items: MasterBankItem[];
  creatingCategory: boolean;
  onCreatingCategoryChange: (open: boolean) => void;
  focusSkillSignal: number;
  onCreateCategory: (payload: MasterBankItemInput) => Promise<MasterBankItem | null>;
  onUpdateCategory: (
    id: string,
    updates: Partial<MasterBankItemInput>
  ) => Promise<MasterBankItem | null>;
  onDeleteCategory: (id: string) => Promise<boolean>;
  onReorderCategories: (reordered: MasterBankItem[]) => Promise<void>;
}

const SUGGESTED_CATEGORIES = [
  "Programming Languages",
  "Frameworks & Libraries",
  "Databases",
  "Cloud & DevOps",
  "Tools",
  "AI & Machine Learning",
  "Other Skills",
] as const;

export function SkillsSection({
  items,
  creatingCategory,
  onCreatingCategoryChange,
  focusSkillSignal,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onReorderCategories,
}: SkillsSectionProps) {
  const categories = useMemo(
    () =>
      items
        .filter((item) => item.item_type === "skill")
        .sort((a, b) => a.sort_order - b.sort_order),
    [items]
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [newCategoryTitle, setNewCategoryTitle] = useState("");
  const [newCategoryError, setNewCategoryError] = useState<string | null>(null);
  const [submittingCategory, setSubmittingCategory] = useState(false);

  const [skillInputs, setSkillInputs] = useState<Record<string, string>>({});
  const [skillErrors, setSkillErrors] = useState<Record<string, string | null>>({});

  const [editingCatTitleId, setEditingCatTitleId] = useState<string | null>(null);
  const [editingCatTitleText, setEditingCatTitleText] = useState("");

  const [editingChip, setEditingChip] = useState<{
    catId: string;
    tagIndex: number;
    value: string;
  } | null>(null);
  const [editingChipError, setEditingChipError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<MasterBankItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const firstSkillInputRef = useRef<HTMLInputElement>(null);
  const newCategoryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusSkillSignal <= 0) return;
    requestAnimationFrame(() => {
      if (creatingCategory) {
        newCategoryInputRef.current?.focus();
      } else {
        firstSkillInputRef.current?.focus();
      }
    });
  }, [focusSkillSignal, creatingCategory]);

  const allSkillsLower = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) {
      for (const tag of cat.tags) {
        map.set(tag.toLowerCase(), cat.title);
      }
    }
    return map;
  }, [categories]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleCategories = useMemo(() => {
    if (!normalizedQuery) return categories;
    return categories.filter(
      (cat) =>
        cat.title.toLowerCase().includes(normalizedQuery) ||
        cat.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery))
    );
  }, [categories, normalizedQuery]);

  const handleCreateCategorySubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedTitle = normalizeSkillName(newCategoryTitle);
    if (!cleanedTitle) {
      setNewCategoryError("Enter a skill category name.");
      return;
    }
    if (categories.some((c) => c.title.toLowerCase() === cleanedTitle.toLowerCase())) {
      setNewCategoryError("A category with that name already exists.");
      return;
    }
    setSubmittingCategory(true);
    setNewCategoryError(null);
    const created = await onCreateCategory({
      item_type: "skill",
      title: cleanedTitle,
      tags: [],
      bullets: [],
      metadata: {},
    });
    setSubmittingCategory(false);
    if (created) {
      onCreatingCategoryChange(false);
      setNewCategoryTitle("");
    }
  };

  const handleAddSkillToCategory = async (category: MasterBankItem) => {
    const raw = skillInputs[category.id] ?? "";
    const cleaned = normalizeSkillName(raw);
    if (!cleaned) {
      setSkillErrors((prev) => ({
        ...prev,
        [category.id]: "Enter a skill name before adding.",
      }));
      return;
    }
    if (cleaned.length > 80) {
      setSkillErrors((prev) => ({
        ...prev,
        [category.id]: "Keep individual skill names under 80 characters.",
      }));
      return;
    }

    const existingOwner = allSkillsLower.get(cleaned.toLowerCase());
    if (existingOwner) {
      setSkillErrors((prev) => ({
        ...prev,
        [category.id]:
          existingOwner === category.title
            ? "This skill already exists."
            : `This skill already exists under "${existingOwner}".`,
      }));
      return;
    }

    setSkillErrors((prev) => ({ ...prev, [category.id]: null }));
    const updated = await onUpdateCategory(category.id, {
      tags: [...category.tags, cleaned],
    });
    if (updated) {
      setSkillInputs((prev) => ({ ...prev, [category.id]: "" }));
    }
  };

  const handleRemoveSkill = async (category: MasterBankItem, tagIndex: number) => {
    const nextTags = category.tags.filter((_, i) => i !== tagIndex);
    await onUpdateCategory(category.id, { tags: nextTags });
  };

  const handleSaveEditedChip = async (category: MasterBankItem) => {
    if (!editingChip || editingChip.catId !== category.id) return;
    const cleaned = normalizeSkillName(editingChip.value);
    if (!cleaned) {
      setEditingChipError("Skill name cannot be empty.");
      return;
    }
    const existingOwner = categories
      .flatMap((c) =>
        c.tags
          .filter((_, idx) => !(c.id === category.id && idx === editingChip.tagIndex))
          .map((t) => ({ lower: t.toLowerCase(), cat: c.title }))
      )
      .find((entry) => entry.lower === cleaned.toLowerCase());

    if (existingOwner) {
      setEditingChipError("This skill already exists.");
      return;
    }

    const nextTags = category.tags.map((t, i) =>
      i === editingChip.tagIndex ? cleaned : t
    );
    const updated = await onUpdateCategory(category.id, { tags: nextTags });
    if (updated) {
      setEditingChip(null);
      setEditingChipError(null);
    }
  };

  const handleSaveCategoryTitle = async (category: MasterBankItem) => {
    const cleaned = normalizeSkillName(editingCatTitleText);
    if (!cleaned || cleaned === category.title) {
      setEditingCatTitleId(null);
      return;
    }
    await onUpdateCategory(category.id, { title: cleaned });
    setEditingCatTitleId(null);
  };

  const moveCategory = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= categories.length) return;
    const reordered = [...categories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    await onReorderCategories(reordered);
  };

  const unusedSuggestedCategories = SUGGESTED_CATEGORIES.filter(
    (name) => !categories.some((c) => c.title.toLowerCase() === name.toLowerCase())
  );

  return (
    <section
      aria-labelledby="section-skill-heading"
      className="rounded-2xl border border-border/80 bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08]"
    >
      <ProfileSectionHeader
        headingId="section-skill-heading"
        title="Technical Skills"
        count={countTechnicalSkills(items)}
        action={
          categories.length > 0 && !creatingCategory ? (
            <button
              type="button"
              onClick={() => {
                onCreatingCategoryChange(true);
                requestAnimationFrame(() => newCategoryInputRef.current?.focus());
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink shadow-2xs transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Plus aria-hidden="true" className="size-3.5" />
              <span>Add Skill Category</span>
            </button>
          ) : undefined
        }
      />

      {categories.length > 0 ? (
        <div className="mb-4">
          <label className="relative block">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
            />
            <span className="sr-only">Search skills</span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search skills or categories…"
              className="h-11 w-full rounded-[10px] border border-border bg-surface pr-3.5 pl-10 text-[15px] text-ink placeholder:text-ink-muted/60 transition focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 dark:border-white/[0.1] dark:bg-[#0B0B0F]"
            />
          </label>
        </div>
      ) : null}

      {creatingCategory ? (
        <form
          onSubmit={handleCreateCategorySubmit}
          className="mb-5 rounded-xl border border-accent/35 bg-canvas/65 p-4 dark:border-emerald-400/30 dark:bg-white/[0.03]"
        >
          <label
            htmlFor="new-skill-category-input"
            className="mb-1.5 block text-xs font-semibold text-ink"
          >
            New Skill Category Name
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              ref={newCategoryInputRef}
              id="new-skill-category-input"
              type="text"
              maxLength={240}
              value={newCategoryTitle}
              onChange={(e) => {
                setNewCategoryTitle(e.target.value);
                if (newCategoryError) setNewCategoryError(null);
              }}
              placeholder="e.g., Programming Languages…"
              className="h-11 flex-1 rounded-[10px] border border-border bg-surface px-3.5 text-sm text-ink focus-visible:border-accent focus-visible:outline-none dark:border-white/[0.1] dark:bg-[#0B0B0F]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={submittingCategory}
                onClick={() => {
                  onCreatingCategoryChange(false);
                  setNewCategoryTitle("");
                  setNewCategoryError(null);
                }}
                className="inline-flex h-11 items-center rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingCategory}
                className="inline-flex h-11 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink hover:bg-primary-hover disabled:opacity-55"
              >
                {submittingCategory ? "Creating…" : "Create Category"}
              </button>
            </div>
          </div>

          {unusedSuggestedCategories.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-ink-muted">Suggestions:</span>
              {unusedSuggestedCategories.slice(0, 5).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNewCategoryTitle(preset)}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-muted transition hover:border-accent/40 hover:text-ink dark:border-white/[0.1]"
                >
                  {preset}
                </button>
              ))}
            </div>
          ) : null}

          {newCategoryError ? (
            <p role="alert" className="mt-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {newCategoryError}
            </p>
          ) : null}
        </form>
      ) : null}

      {categories.length === 0 && !creatingCategory ? (
        <div className="space-y-4">
          <ProfileEmptyState
            title="No technical skills added yet"
            hint="Group languages, frameworks, tools, or domains into categories."
            actionLabel="Add Skill Category"
            onAction={() => {
              onCreatingCategoryChange(true);
              requestAnimationFrame(() => newCategoryInputRef.current?.focus());
            }}
          />
          <div className="flex flex-wrap justify-center gap-2">
            {SUGGESTED_CATEGORIES.slice(0, 3).map((catName) => (
              <button
                key={catName}
                type="button"
                onClick={() =>
                  void onCreateCategory({
                    item_type: "skill",
                    title: catName,
                    tags: [],
                    bullets: [],
                    metadata: {},
                  })
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-medium text-ink-muted transition hover:border-accent/45 hover:text-ink dark:border-white/[0.1]"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                <span>{catName}</span>
              </button>
            ))}
          </div>
        </div>
      ) : visibleCategories.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-ink-muted">
          No skills match &ldquo;{searchQuery.trim()}&rdquo;.
        </p>
      ) : (
        <div className="space-y-3">
          {visibleCategories.map((category, idx) => {
            const catInput = skillInputs[category.id] ?? "";
            const catError = skillErrors[category.id] ?? null;
            const filteredTags = normalizedQuery
              ? category.tags
                  .map((tag, tagIdx) => ({ tag, tagIdx }))
                  .filter(
                    ({ tag }) =>
                      category.title.toLowerCase().includes(normalizedQuery) ||
                      tag.toLowerCase().includes(normalizedQuery)
                  )
              : category.tags.map((tag, tagIdx) => ({ tag, tagIdx }));

            return (
              <div
                key={category.id}
                className="rounded-xl border border-border/80 bg-surface p-4 dark:border-white/[0.08] dark:bg-white/[0.02]"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  {editingCatTitleId === category.id ? (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        type="text"
                        aria-label="Edit category name"
                        value={editingCatTitleText}
                        onChange={(e) => setEditingCatTitleText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void handleSaveCategoryTitle(category);
                          } else if (e.key === "Escape") {
                            setEditingCatTitleId(null);
                          }
                        }}
                        className="h-9 min-w-0 flex-1 rounded-lg border border-accent bg-surface px-2.5 text-sm font-semibold text-ink focus:outline-none dark:bg-[#0B0B0F]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveCategoryTitle(category)}
                        className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-primary-ink"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-sm font-semibold text-ink">
                        {category.title}
                      </h3>
                      <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums text-ink-muted dark:bg-white/[0.08]">
                        {category.tags.length}
                      </span>
                      <button
                        type="button"
                        aria-label={`Rename ${category.title}`}
                        onClick={() => {
                          setEditingCatTitleId(category.id);
                          setEditingCatTitleText(category.title);
                        }}
                        className="inline-flex size-7 items-center justify-center rounded-md text-ink-muted transition hover:bg-surface hover:text-ink"
                      >
                        <Pencil aria-hidden="true" className="size-3" />
                      </button>
                    </div>
                  )}

                  {!normalizedQuery ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label={`Move ${category.title} up`}
                        onClick={() => void moveCategory(idx, -1)}
                        className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-35 dark:border-white/[0.1]"
                      >
                        <ArrowUp aria-hidden="true" className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === categories.length - 1}
                        aria-label={`Move ${category.title} down`}
                        onClick={() => void moveCategory(idx, 1)}
                        className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-35 dark:border-white/[0.1]"
                      >
                        <ArrowDown aria-hidden="true" className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${category.title} category`}
                        onClick={() => setDeleteTarget(category)}
                        className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-white/[0.1] dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                      >
                        <Trash2 aria-hidden="true" className="size-3.5" />
                      </button>
                    </div>
                  ) : null}
                </div>

                {/* Skill Chips */}
                <div className="flex flex-wrap gap-2">
                  {filteredTags.length === 0 ? (
                    <p className="text-xs text-ink-muted">No skills in this category yet.</p>
                  ) : (
                    filteredTags.map(({ tag, tagIdx }) => {
                      const isEditingThisChip =
                        editingChip?.catId === category.id &&
                        editingChip.tagIndex === tagIdx;

                      if (isEditingThisChip) {
                        return (
                          <div key={`${category.id}-${tagIdx}`} className="inline-flex items-center gap-1">
                            <input
                              type="text"
                              autoFocus
                              aria-label={`Edit skill ${tag}`}
                              value={editingChip.value}
                              onChange={(e) => {
                                setEditingChip({ ...editingChip, value: e.target.value });
                                if (editingChipError) setEditingChipError(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  void handleSaveEditedChip(category);
                                } else if (e.key === "Escape") {
                                  setEditingChip(null);
                                  setEditingChipError(null);
                                }
                              }}
                              className="h-8 w-36 rounded-lg border border-accent bg-surface px-2.5 text-xs font-medium text-ink focus:outline-none dark:bg-[#0B0B0F]"
                            />
                            <button
                              type="button"
                              aria-label="Confirm skill edit"
                              onClick={() => void handleSaveEditedChip(category)}
                              className="inline-flex size-8 items-center justify-center rounded-lg bg-primary text-primary-ink"
                            >
                              <Check aria-hidden="true" className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Cancel skill edit"
                              onClick={() => {
                                setEditingChip(null);
                                setEditingChipError(null);
                              }}
                              className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted"
                            >
                              <X aria-hidden="true" className="size-3.5" />
                            </button>
                          </div>
                        );
                      }

                      return (
                        <span
                          key={`${category.id}-${tagIdx}-${tag}`}
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-surface py-1 pr-1.5 pl-3 text-xs font-medium text-ink dark:border-white/[0.1]"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setEditingChip({ catId: category.id, tagIndex: tagIdx, value: tag });
                              setEditingChipError(null);
                            }}
                            title="Edit skill"
                            className="hover:text-accent focus-visible:outline-none dark:hover:text-emerald-300"
                          >
                            {tag}
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${tag}`}
                            onClick={() => void handleRemoveSkill(category, tagIdx)}
                            className="inline-flex size-5 items-center justify-center rounded-full text-ink-muted transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                          >
                            <X aria-hidden="true" className="size-3" />
                          </button>
                        </span>
                      );
                    })
                  )}
                </div>

                {editingChip?.catId === category.id && editingChipError ? (
                  <p role="alert" className="mt-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                    {editingChipError}
                  </p>
                ) : null}

                {/* Quick Enter-to-add Skill Input */}
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <label className="sr-only" htmlFor={`add-skill-${category.id}`}>
                      Add skill to {category.title}
                    </label>
                    <input
                      ref={idx === 0 ? firstSkillInputRef : undefined}
                      id={`add-skill-${category.id}`}
                      type="text"
                      maxLength={80}
                      value={catInput}
                      onChange={(e) => {
                        setSkillInputs((prev) => ({
                          ...prev,
                          [category.id]: e.target.value,
                        }));
                        if (catError) {
                          setSkillErrors((prev) => ({ ...prev, [category.id]: null }));
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleAddSkillToCategory(category);
                        }
                      }}
                      placeholder={`Add to ${category.title} (press Enter)…`}
                      className="h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-xs text-ink placeholder:text-ink-muted/60 focus-visible:border-accent focus-visible:outline-none dark:border-white/[0.1] dark:bg-[#0B0B0F]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleAddSkillToCategory(category)}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:border-white/[0.1] dark:hover:text-emerald-300"
                  >
                    <Plus aria-hidden="true" className="size-3.5" />
                    <span>Add skill</span>
                  </button>
                </div>

                {catError ? (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                    {catError}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <DeleteConfirmationDialog
        open={Boolean(deleteTarget)}
        entryTitle={deleteTarget?.title ?? ""}
        sectionLabel="Technical Skills"
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          await onDeleteCategory(deleteTarget.id);
          setDeleting(false);
          setDeleteTarget(null);
        }}
      />
    </section>
  );
}

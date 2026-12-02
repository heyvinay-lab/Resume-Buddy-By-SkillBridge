"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  FileUp,
  Loader2,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { MasterBankItemModal } from "@/components/master-bank/MasterBankItemModal";
import { ProfileEditorCard } from "@/components/master-bank/ProfileEditorCard";
import { ResumeImportModal } from "@/components/master-bank/ResumeImportModal";
import { useToast } from "@/components/ui/ToastProvider";
import {
  createMasterBankItems,
  deleteMasterBankItem,
  fetchMasterBank,
  reorderMasterBankItems,
  updateMasterBankItem,
  type MasterBankItemInput,
} from "@/lib/api/client";
import {
  mergeUniqueMasterBankItems,
  subscribeMasterBankUpdated,
} from "@/lib/master-bank/events";
import {
  SNAPPY_SPRING,
  staggerContainer,
  staggerItem,
} from "@/lib/motion";
import { hasCompletedOnboarding } from "@/lib/resume/base-resume";
import type {
  MasterBankItem,
  MasterBankItemType,
  Profile,
} from "@/types/resume";

const SECTION_META: ReadonlyArray<{
  type: MasterBankItemType;
  label: string;
}> = [
  { type: "experience", label: "Experience" },
  { type: "project", label: "Projects" },
  { type: "education", label: "Education" },
  { type: "skill", label: "Technical Skills" },
  { type: "certification", label: "Certifications" },
  { type: "achievement", label: "Achievements" },
];

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [items, setItems] = useState<MasterBankItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<MasterBankItemType | "all">(
    "all"
  );

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [modalDefaultType, setModalDefaultType] =
    useState<MasterBankItemType>("experience");
  const [editingItem, setEditingItem] = useState<MasterBankItem | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    const currentUser = user;
    let active = true;

    async function loadProfile() {
      try {
        const res = await fetchMasterBank((msg) =>
          showToast({ type: "error", message: msg })
        );
        if (!active) return;

        const skipped =
          typeof window !== "undefined" &&
          window.sessionStorage.getItem(
            `rb_onboarding_skipped_${currentUser.uid}`
          ) === "1";

        if (!hasCompletedOnboarding(res.profile, res.items) && !skipped) {
          router.replace("/onboarding");
          return;
        }

        setProfile(res.profile);
        setItems(res.items);
      } catch {
        // Error toast already fired
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();
    return () => {
      active = false;
    };
  }, [authLoading, user, router, showToast]);

  useEffect(() => {
    return subscribeMasterBankUpdated((detail) => {
      if (detail.profile) setProfile(detail.profile);
      if (detail.items) {
        const nextItems = detail.items;
        setItems((prev) => mergeUniqueMasterBankItems(prev, nextItems));
      }
    });
  }, []);

  const countsByType = useMemo(() => {
    const counts: Record<MasterBankItemType, number> = {
      experience: 0,
      project: 0,
      education: 0,
      skill: 0,
      certification: 0,
      achievement: 0,
    };
    for (const item of items) {
      counts[item.item_type] += 1;
    }
    return counts;
  }, [items]);

  const sectionsToDisplay =
    activeFilter === "all"
      ? SECTION_META
      : SECTION_META.filter((s) => s.type === activeFilter);

  const handleSaveItem = async (
    payload: MasterBankItemInput,
    editingId?: string
  ) => {
    if (editingId) {
      const res = await updateMasterBankItem(editingId, payload, (msg) =>
        showToast({ type: "error", message: msg })
      );
      setItems((prev) =>
        prev.map((item) => (item.id === editingId ? res.item : item))
      );
      showToast({ type: "success", message: "Profile entry updated." });
      return;
    }

    const sectionItems = items.filter((i) => i.item_type === payload.item_type);
    const nextSort =
      sectionItems.length > 0
        ? Math.max(...sectionItems.map((i) => i.sort_order)) + 1
        : 0;
    const res = await createMasterBankItems(
      { ...payload, sort_order: nextSort },
      (msg) => showToast({ type: "error", message: msg })
    );
    setItems((prev) => [...prev, ...res.items]);
    showToast({ type: "success", message: "Entry added to your Profile." });
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMasterBankItem(id, (msg) =>
        showToast({ type: "error", message: msg })
      );
      setItems((prev) => prev.filter((item) => item.id !== id));
      showToast({ type: "info", message: "Entry removed from Profile." });
    } catch {
      // Handled via toast
    }
  };

  const handleMove = async (
    sectionItems: MasterBankItem[],
    index: number,
    direction: -1 | 1
  ) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sectionItems.length) return;

    const reordered = [...sectionItems];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const updates = reordered.map((item, idx) => ({
      id: item.id,
      sort_order: idx,
    }));
    const orderMap = new Map(updates.map((u) => [u.id, u.sort_order]));

    setItems((prev) =>
      prev.map((item) =>
        orderMap.has(item.id)
          ? { ...item, sort_order: orderMap.get(item.id) ?? item.sort_order }
          : item
      )
    );

    try {
      await reorderMasterBankItems(updates, (msg) =>
        showToast({ type: "error", message: msg })
      );
    } catch {
      const fresh = await fetchMasterBank();
      setItems(fresh.items);
    }
  };

  return (
    <AppShell
      title="Profile"
      subtitle="All your permanent career details in one place. Creating tailored resumes never modifies anything here."
      actions={
        <>
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-accent/40 bg-accent-soft/60 px-3.5 py-2 text-xs font-semibold text-accent transition hover:bg-accent-soft dark:border-purple-400/30 dark:text-purple-300 dark:hover:bg-purple-500/25"
          >
            <FileUp className="h-3.5 w-3.5" />
            Import from Resume
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setModalDefaultType(
                activeFilter === "all" ? "experience" : activeFilter
              );
              setItemModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-purple-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Entry
          </button>
        </>
      }
    >
      {loading ? (
        <div className="flex h-60 items-center justify-center rounded-2xl border border-border bg-surface">
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-ink-muted">
            <Lock className="h-4 w-4 shrink-0 text-accent dark:text-purple-300" />
            <span>
              <strong className="text-ink">Permanent source of truth:</strong>{" "}
              Job-tailored resumes read from this Profile to build separate A4
              snapshots — your base bullets, links, and dates stay untouched
              here.
            </span>
          </div>

          {profile ? (
            <ProfileEditorCard
              key={profile.updated_at}
              profile={profile}
              onProfileUpdated={(next) => setProfile(next)}
            />
          ) : null}

          {/* Section Filter Pills */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveFilter("all")}
              className={`relative z-10 inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeFilter === "all"
                  ? "text-accent dark:text-purple-300"
                  : "border border-border bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              {activeFilter === "all" ? (
                <motion.span
                  layoutId="profile-filter-pill"
                  transition={SNAPPY_SPRING}
                  className="absolute inset-0 -z-10 rounded-xl border border-accent/25 bg-accent-soft shadow-xs dark:border-purple-400/30 dark:bg-purple-500/20"
                />
              ) : null}
              <span>All Sections</span>
              <span
                className={
                  activeFilter === "all"
                    ? "rounded-full bg-white/75 px-1.5 py-0.5 text-[11px] tabular-nums text-accent dark:bg-purple-400/20 dark:text-purple-200"
                    : "rounded-full bg-canvas px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted"
                }
              >
                {items.length}
              </span>
            </button>

            {SECTION_META.map((sec) => {
              const active = activeFilter === sec.type;
              return (
                <button
                  key={sec.type}
                  type="button"
                  onClick={() => setActiveFilter(sec.type)}
                  className={`relative z-10 inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "text-accent dark:text-purple-300"
                      : "border border-border bg-surface text-ink-muted hover:text-ink"
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="profile-filter-pill"
                      transition={SNAPPY_SPRING}
                      className="absolute inset-0 -z-10 rounded-xl border border-accent/25 bg-accent-soft shadow-xs dark:border-purple-400/30 dark:bg-purple-500/20"
                    />
                  ) : null}
                  <span>{sec.label}</span>
                  <span
                    className={
                      active
                        ? "rounded-full bg-white/75 px-1.5 py-0.5 text-[11px] tabular-nums text-accent dark:bg-purple-400/20 dark:text-purple-200"
                        : "rounded-full bg-canvas px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted"
                    }
                  >
                    {countsByType[sec.type]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* All Sections Stacked Cleanly */}
          <div className="space-y-6">
            {sectionsToDisplay.map((sec) => {
              const sectionItems = items
                .filter((item) => item.item_type === sec.type)
                .sort((a, b) => a.sort_order - b.sort_order);

              return (
                <section key={sec.type} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-ink">
                      {sec.label}{" "}
                      <span className="text-xs font-normal tabular-nums text-ink-muted">
                        ({sectionItems.length})
                      </span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(null);
                        setModalDefaultType(sec.type);
                        setItemModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:hover:border-purple-400/45 dark:hover:text-purple-300"
                    >
                      <Plus className="h-3 w-3" />
                      Add {sec.label}
                    </button>
                  </div>

                  {sectionItems.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-surface px-5 py-6 text-center text-xs text-ink-muted">
                      No {sec.label.toLowerCase()} added yet.
                    </div>
                  ) : (
                    <motion.div
                      variants={staggerContainer(0.04)}
                      initial="hidden"
                      animate="visible"
                      className="space-y-3"
                    >
                      {sectionItems.map((item, idx) => (
                        <motion.div
                          key={item.id}
                          variants={staggerItem}
                          className="rounded-2xl border border-border bg-surface p-5 shadow-2xs transition-colors hover:border-accent/30"
                        >
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                            <div className="min-w-0 space-y-1">
                              <h3 className="font-display text-base font-bold text-ink">
                                {item.title}
                              </h3>
                              {item.subtitle ||
                              item.start_date ||
                              item.location ? (
                                <p className="text-xs font-medium text-ink-muted">
                                  {[
                                    item.subtitle,
                                    item.location,
                                    item.metadata.year_label ||
                                      (item.start_date
                                        ? `${item.start_date} – ${item.is_current ? "Present" : item.end_date || ""}`
                                        : null),
                                  ]
                                    .filter(Boolean)
                                    .join(" • ")}
                                </p>
                              ) : null}
                              {item.metadata.gpa_or_score ? (
                                <p className="text-xs text-ink-muted">
                                  {item.metadata.gpa_or_score}
                                </p>
                              ) : null}
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleMove(sectionItems, idx, -1)
                                }
                                disabled={idx === 0}
                                aria-label="Move up"
                                className="rounded-lg border border-border p-1.5 text-ink-muted hover:text-ink disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMove(sectionItems, idx, 1)}
                                disabled={idx === sectionItems.length - 1}
                                aria-label="Move down"
                                className="rounded-lg border border-border p-1.5 text-ink-muted hover:text-ink disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItem(item);
                                  setModalDefaultType(item.item_type);
                                  setItemModalOpen(true);
                                }}
                                aria-label={`Edit ${item.title}`}
                                className="rounded-lg border border-border p-1.5 text-ink-muted hover:border-accent hover:text-accent"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(item.id)}
                                aria-label={`Delete ${item.title}`}
                                className="rounded-lg border border-border p-1.5 text-ink-muted hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:hover:border-rose-500/35 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {item.tags.length > 0 ? (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {item.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full border border-border bg-canvas px-2.5 py-0.5 text-xs font-medium text-ink"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          ) : null}

                          {item.bullets.length > 0 ? (
                            <ul className="mt-3 list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink-muted">
                              {item.bullets.map((bullet, bIdx) => (
                                <li key={bIdx}>{bullet}</li>
                              ))}
                            </ul>
                          ) : null}
                        </motion.div>
                      ))}
                    </motion.div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      <ResumeImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onSwitchToManual={() => {
          setEditingItem(null);
          setItemModalOpen(true);
        }}
        onImported={(nextProfile, importedItems) => {
          setProfile(nextProfile);
          if (importedItems.length > 0) {
            setItems((prev) => mergeUniqueMasterBankItems(prev, importedItems));
          }
        }}
      />

      <MasterBankItemModal
        key={editingItem?.id ?? `new-${modalDefaultType}-${itemModalOpen}`}
        open={itemModalOpen}
        defaultType={modalDefaultType}
        editingItem={editingItem}
        onClose={() => {
          setItemModalOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleSaveItem}
      />
    </AppShell>
  );
}

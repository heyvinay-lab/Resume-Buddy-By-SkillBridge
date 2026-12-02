"use client";

import { useEffect, useMemo, useState } from "react";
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
import type {
  MasterBankItem,
  MasterBankItemType,
  Profile,
} from "@/types/resume";

const BANK_TABS: ReadonlyArray<{
  type: MasterBankItemType;
  label: string;
}> = [
  { type: "experience", label: "Experience" },
  { type: "project", label: "All Projects" },
  { type: "education", label: "Education" },
  { type: "skill", label: "Technical Skills" },
  { type: "certification", label: "Certifications" },
  { type: "achievement", label: "Achievements" },
];

export default function MasterBankPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [items, setItems] = useState<MasterBankItem[]>([]);
  const [activeTab, setActiveTab] = useState<MasterBankItemType>("experience");

  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterBankItem | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;

    async function load() {
      try {
        const res = await fetchMasterBank((msg) =>
          showToast({ type: "error", message: msg })
        );
        if (!active) return;
        setProfile(res.profile);
        setItems(res.items);
      } catch {
        // Error toast already fired
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [authLoading, user, showToast]);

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

  const visibleItems = useMemo(
    () =>
      items
        .filter((item) => item.item_type === activeTab)
        .sort((a, b) => a.sort_order - b.sort_order),
    [items, activeTab]
  );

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
      showToast({ type: "success", message: "Master Bank item updated." });
      return;
    }

    const nextSort =
      visibleItems.length > 0
        ? Math.max(...visibleItems.map((i) => i.sort_order)) + 1
        : 0;
    const res = await createMasterBankItems(
      { ...payload, sort_order: nextSort },
      (msg) => showToast({ type: "error", message: msg })
    );
    setItems((prev) => [...prev, ...res.items]);
    setActiveTab(payload.item_type);
    showToast({ type: "success", message: "Item added to Master Bank." });
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMasterBankItem(id, (msg) =>
        showToast({ type: "error", message: msg })
      );
      setItems((prev) => prev.filter((item) => item.id !== id));
      showToast({ type: "info", message: "Item removed from Master Bank." });
    } catch {
      // Handled via toast
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= visibleItems.length) return;

    const reordered = [...visibleItems];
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
      // Reload clean order on failure
      const fresh = await fetchMasterBank();
      setItems(fresh.items);
    }
  };

  return (
    <AppShell
      title="Master Career Bank"
      subtitle="Your permanent career source of truth. Tailored resumes never overwrite these records."
      actions={
        <>
          <button
            type="button"
            onClick={() => setPdfModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-accent/40 bg-accent-soft/60 px-3.5 py-2 text-xs font-semibold text-accent transition hover:bg-accent-soft"
          >
            <FileUp className="h-3.5 w-3.5" />
            AI Import (PDF / DOCX / Text)
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setItemModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-purple-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Item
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
            <Lock className="h-4 w-4 shrink-0 text-accent" />
            <span>
              <strong className="text-ink">Permanent storage:</strong> AI
              tailoring reads from this Master Bank to build separate job
              snapshots — your base bullets and dates stay intact here.
            </span>
          </div>

          {profile ? (
            <ProfileEditorCard
              key={profile.updated_at}
              profile={profile}
              onProfileUpdated={(next) => setProfile(next)}
            />
          ) : null}

          {/* Categorized Tabs */}
          <section className="space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {BANK_TABS.map((tab) => {
                const active = activeTab === tab.type;
                return (
                  <button
                    key={tab.type}
                    type="button"
                    onClick={() => setActiveTab(tab.type)}
                    className={
                      active
                        ? "inline-flex shrink-0 items-center gap-2 rounded-xl bg-ink px-3.5 py-2 text-xs font-semibold text-white"
                        : "inline-flex shrink-0 items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
                    }
                  >
                    <span>{tab.label}</span>
                    <span
                      className={
                        active
                          ? "rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[10px]"
                          : "rounded-full bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-muted"
                      }
                    >
                      {countsByType[tab.type]}
                    </span>
                  </button>
                );
              })}
            </div>

            {visibleItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
                <p className="text-sm font-semibold text-ink">
                  No{" "}
                  {BANK_TABS.find((t) => t.type === activeTab)?.label.toLowerCase()}{" "}
                  added yet.
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Add items manually or import from PDF, DOCX, or pasted text.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setItemModalOpen(true);
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add {BANK_TABS.find((t) => t.type === activeTab)?.label}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-border bg-surface p-5 shadow-2xs"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 space-y-1">
                        <h3 className="font-display text-base font-bold text-ink">
                          {item.title}
                        </h3>
                        {item.subtitle || item.start_date || item.location ? (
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
                          <p className="font-mono text-[11px] text-ink-muted">
                            {item.metadata.gpa_or_score}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleMove(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move up"
                          className="rounded-lg border border-border p-1.5 text-ink-muted hover:text-ink disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMove(idx, 1)}
                          disabled={idx === visibleItems.length - 1}
                          aria-label="Move down"
                          className="rounded-lg border border-border p-1.5 text-ink-muted hover:text-ink disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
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
                          className="rounded-lg border border-border p-1.5 text-ink-muted hover:border-red-200 hover:bg-red-50 hover:text-red-700"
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
                            className="rounded-md border border-border bg-canvas px-2 py-0.5 font-mono text-[11px] text-ink"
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
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <ResumeImportModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        onSwitchToManual={() => {
          setEditingItem(null);
          setItemModalOpen(true);
        }}
        onImported={(nextProfile, importedItems) => {
          setProfile(nextProfile);
          if (importedItems.length > 0) {
            setItems((prev) => {
              const existingIds = new Set(prev.map((item) => item.id));
              return [
                ...prev,
                ...importedItems.filter((item) => !existingIds.has(item.id)),
              ];
            });
          }
        }}
      />

      <MasterBankItemModal
        key={editingItem?.id ?? `new-${activeTab}-${itemModalOpen}`}
        open={itemModalOpen}
        defaultType={activeTab}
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

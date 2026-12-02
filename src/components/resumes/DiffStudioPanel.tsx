"use client";

import { useState } from "react";
import { Check, CheckCheck, Edit3, RotateCcw, X } from "lucide-react";
import type { DiffItem, DiffStatus } from "@/types/resume";

interface DiffStudioPanelProps {
  diffItems: DiffItem[];
  saving: boolean;
  onUpdateDiffs: (nextDiffs: DiffItem[]) => Promise<void>;
}

const STATUS_BADGE: Record<DiffStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  accepted: "bg-emerald-100 text-emerald-800",
  rejected: "bg-stone-200 text-stone-700",
  edited: "bg-accent-soft text-accent",
};

export function DiffStudioPanel({
  diffItems,
  saving,
  onUpdateDiffs,
}: DiffStudioPanelProps) {
  const [editingDiffId, setEditingDiffId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  const setSingleStatus = async (diffId: string, status: DiffStatus) => {
    const next = diffItems.map((item) =>
      item.id === diffId ? { ...item, status } : item
    );
    await onUpdateDiffs(next);
  };

  const handleBulkStatus = async (status: "accepted" | "pending") => {
    const next = diffItems.map((item) => ({ ...item, status }));
    await onUpdateDiffs(next);
  };

  const startEdit = (item: DiffItem) => {
    setEditingDiffId(item.id);
    setEditDraft(item.edited_text ?? item.suggested_text);
  };

  const saveEdit = async (diffId: string) => {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    const next = diffItems.map((item) =>
      item.id === diffId
        ? { ...item, edited_text: trimmed, status: "edited" as const }
        : item
    );
    await onUpdateDiffs(next);
    setEditingDiffId(null);
  };

  const pendingCount = diffItems.filter((d) => d.status === "pending").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-3.5 py-2.5">
        <span className="font-mono text-[11px] text-ink-muted">
          {diffItems.length} proposal(s) • {pendingCount} pending
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving || diffItems.length === 0}
            onClick={() => handleBulkStatus("accepted")}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Accept All
          </button>
          <button
            type="button"
            disabled={saving || diffItems.length === 0}
            onClick={() => handleBulkStatus("pending")}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink disabled:opacity-50"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Pending
          </button>
        </div>
      </div>

      {diffItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-ink-muted">
          No diff proposals in this tailored resume.
        </div>
      ) : (
        <div className="space-y-3">
          {diffItems.map((diff) => {
            const isEditing = editingDiffId === diff.id;
            return (
              <div
                key={diff.id}
                className="space-y-2.5 rounded-xl border border-border bg-surface p-4 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    {diff.section}
                    {diff.bullet_index !== null
                      ? ` • Bullet #${diff.bullet_index + 1}`
                      : ""}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${STATUS_BADGE[diff.status]}`}
                  >
                    {diff.status}
                  </span>
                </div>

                {/* Original vs Suggested */}
                <div className="space-y-1.5 text-xs leading-relaxed">
                  {diff.original_text ? (
                    <div className="rounded-lg bg-red-50/70 px-3 py-2 text-red-900/80 line-through">
                      {diff.original_text}
                    </div>
                  ) : null}

                  {isEditing ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="w-full rounded-lg border border-accent px-3 py-2 text-xs leading-relaxed text-ink focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingDiffId(null)}
                          className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink-muted"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => saveEdit(diff.id)}
                          className="rounded-lg bg-accent px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Save Edit
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 font-medium text-emerald-950">
                      {diff.status === "edited" && diff.edited_text
                        ? diff.edited_text
                        : diff.suggested_text}
                    </div>
                  )}
                </div>

                <p className="text-[11px] leading-relaxed text-ink-muted">
                  <strong className="text-ink">Why:</strong> {diff.rationale}
                </p>

                {diff.matched_keywords.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {diff.matched_keywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded bg-accent-soft/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                ) : null}

                {!isEditing ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setSingleStatus(diff.id, "accepted")}
                      className={
                        diff.status === "accepted"
                          ? "inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                          : "inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-emerald-400 hover:text-emerald-700"
                      }
                    >
                      <Check className="h-3 w-3" />
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setSingleStatus(diff.id, "rejected")}
                      className={
                        diff.status === "rejected"
                          ? "inline-flex items-center gap-1 rounded-lg bg-stone-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                          : "inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink-muted hover:border-red-300 hover:text-red-700"
                      }
                    >
                      <X className="h-3 w-3" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => startEdit(diff)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink-muted hover:border-accent hover:text-accent"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

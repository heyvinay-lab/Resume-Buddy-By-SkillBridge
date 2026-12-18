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
  pending:
    "bg-amber-100 text-amber-800 dark:border dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300",
  accepted:
    "bg-emerald-100 text-emerald-800 dark:border dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300",
  rejected:
    "bg-rose-100 text-rose-800 dark:border dark:border-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300",
  edited:
    "bg-accent-soft text-accent dark:border dark:border-emerald-400/25 dark:text-emerald-300",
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

  const handleBulkStatus = async (status: "accepted" | "pending" | "rejected") => {
    const next = diffItems.map((item) => status === "pending" || item.status === "pending" ? { ...item, status } : item);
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-3.5 py-2.5 dark:bg-[#0B0B0F]">
        <span className="text-xs font-medium tabular-nums text-ink-muted">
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
            Accept pending
          </button>
          <button type="button" disabled={saving || pendingCount === 0} onClick={() => handleBulkStatus("rejected")}
            className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold hover:bg-surface disabled:opacity-50">Reject pending</button>
          <button
            type="button"
            disabled={saving || diffItems.length === 0}
            onClick={() => handleBulkStatus("pending")}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-muted transition hover:text-ink disabled:opacity-50 dark:bg-elevated"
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
                className="space-y-2.5 rounded-xl border border-border bg-surface p-4 shadow-2xs dark:bg-[#111118]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                    {diff.section}
                    {diff.bullet_index !== null
                      ? ` • Bullet #${diff.bullet_index + 1}`
                      : ""}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[diff.status]}`}
                  >
                    {diff.status}
                  </span>
                </div>

                {/* Original vs Suggested */}
                <div className="space-y-1.5 text-xs leading-relaxed">
                  {diff.original_text ? (
                    <div className="rounded-lg border border-rose-200/70 bg-rose-50/75 px-3 py-2 text-rose-900/85 line-through dark:border-rose-500/20 dark:bg-rose-500/15 dark:text-rose-200/90">
                      {diff.original_text}
                    </div>
                  ) : null}

                  {isEditing ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="w-full rounded-lg border border-accent bg-surface px-3 py-2 text-xs leading-relaxed text-ink focus:outline-none dark:border-emerald-400 dark:bg-[#0B0B0F]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingDiffId(null)}
                          className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => saveEdit(diff.id)}
                          className="rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-ink hover:bg-primary-hover"
                        >
                          Save Edit
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/75 px-3 py-2 font-medium text-emerald-950 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-200">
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
                        className="rounded-md bg-accent-soft/75 px-2 py-0.5 text-[11px] font-medium text-accent dark:border dark:border-emerald-400/20 dark:text-emerald-300"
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
                          : "inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:border-emerald-400 hover:text-emerald-700 dark:hover:border-emerald-500/45 dark:hover:text-emerald-300"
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
                          ? "inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                          : "inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink-muted transition hover:border-rose-300 hover:text-rose-700 dark:hover:border-rose-500/45 dark:hover:text-rose-300"
                      }
                    >
                      <X className="h-3 w-3" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => startEdit(diff)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold text-ink-muted transition hover:border-accent hover:text-accent dark:hover:border-emerald-400/45 dark:hover:text-emerald-300"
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

"use client";

import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  CheckCheck,
  Edit3,
  Link2,
  MinusCircle,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Save,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { FitStatusBadge } from "@/components/templates/FitStatusBadge";
import {
  ResumeRenderer,
  type OverflowReport,
} from "@/components/templates/ResumeRenderer";
import { computeWordDiff } from "@/features/onboarding/services/textDiff";
import type {
  TailoringChange,
  TailoringResponseBundle,
} from "@/features/tailoring/schemas";
import type {
  MasterBankItem,
  ResumeTemplateId,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

interface BeforeAfterComparisonProps {
  bundle: TailoringResponseBundle;
  templateId: ResumeTemplateId;
  spacingMode: SpacingMode;
  changes: TailoringChange[];
  onChangesUpdate: (next: TailoringChange[], previousSnapshot?: TailoringChange[]) => void;
  onUndoLastChange: () => void;
  canUndo: boolean;
  onRegenerateSection: (section: string) => void;
  regeneratingSection: string | null;
  onSaveTailoredResume: (materializedContent: TailoredResumeContent) => void;
  saving: boolean;
  onContinueOriginal: () => void;
  onTryAgain: () => void;
  onEditQuestions: () => void;
}

const ACTION_BADGE: Record<
  TailoringChange["action"],
  { label: string; className: string; icon: typeof PlusCircle }
> = {
  include: {
    label: "Added",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
    icon: PlusCircle,
  },
  exclude: {
    label: "Removed",
    className:
      "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
    icon: MinusCircle,
  },
  rewrite: {
    label: "Rewritten",
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
    icon: Edit3,
  },
  reorder: {
    label: "Reordered",
    className:
      "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300",
    icon: ArrowUpDown,
  },
  reclassify: {
    label: "Reordered & Grouped",
    className:
      "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300",
    icon: ArrowUpDown,
  },
};

function resolveSectionArrayKey(
  section: string
): "experience" | "projects" | "skills" | "certifications" | "achievements" | null {
  if (section === "experience") return "experience";
  if (section === "project" || section === "projects") return "projects";
  if (section === "skill" || section === "skills") return "skills";
  if (section === "certification" || section === "certifications") return "certifications";
  if (section === "achievement" || section === "achievements") return "achievements";
  return null;
}

/**
 * Deterministically materializes a live `TailoredResumeContent` from `originalContent`,
 * `proposedContent`, and user Accept/Reject/Edit decisions on `changes`.
 */
export function materializeTailoredContent(
  originalContent: TailoredResumeContent,
  proposedContent: TailoredResumeContent,
  changes: TailoringChange[]
): TailoredResumeContent {
  const result = structuredClone(proposedContent);

  // Restore original item if an "exclude" change was rejected, or remove if "include" was rejected
  for (const ch of changes) {
    if (ch.action === "exclude" && ch.status === "rejected" && ch.entryId) {
      const key = resolveSectionArrayKey(ch.section);
      if (key) {
        const origItem = (originalContent[key] ?? []).find((i) => i.id === ch.entryId);
        const targetArr = (result[key] ?? []) as MasterBankItem[];
        if (origItem && !targetArr.some((i) => i.id === origItem.id)) {
          targetArr.push(structuredClone(origItem));
        }
      }
    }

    if (ch.action === "include" && ch.status === "rejected" && ch.entryId) {
      const key = resolveSectionArrayKey(ch.section);
      if (key) {
        result[key] = ((result[key] ?? []) as MasterBankItem[]).filter(
          (i) => i.id !== ch.entryId
        );
      }
    }

    if (ch.section === "skill" && ch.action === "reorder" && ch.status === "rejected") {
      if (ch.entryId) {
        const origSkill = originalContent.skills.find((s) => s.id === ch.entryId);
        const targetSkill = result.skills.find((s) => s.id === ch.entryId);
        if (origSkill && targetSkill) {
          targetSkill.tags = origSkill.tags.filter((t) =>
            targetSkill.tags.some((cur) => cur.toLowerCase() === t.toLowerCase())
          );
        }
      } else {
        const origOrder = new Map(originalContent.skills.map((s, idx) => [s.id, idx]));
        result.skills.sort(
          (a, b) => (origOrder.get(a.id) ?? 99) - (origOrder.get(b.id) ?? 99)
        );
      }
    }

    if (ch.section === "skill" && ch.action === "reclassify" && ch.status === "rejected") {
      result.skills = structuredClone(originalContent.skills);
    }

    if (ch.action === "rewrite") {
      const activeText =
        ch.status === "accepted"
          ? ch.proposedText ?? ch.originalText ?? ""
          : ch.status === "edited"
            ? ch.editedText ?? ch.proposedText ?? ""
            : ch.originalText ?? "";

      if (ch.section === "summary") {
        result.summary = activeText;
      } else if (ch.entryId && ch.bulletIndex !== null && ch.bulletIndex !== undefined) {
        const buckets = [
          ...result.experience,
          ...result.projects,
          ...result.education,
          ...result.certifications,
          ...result.achievements,
          ...(result.volunteer ?? []),
          ...(result.publications ?? []),
        ];
        const targetItem = buckets.find((item) => item.id === ch.entryId);
        if (targetItem && ch.bulletIndex >= 0 && ch.bulletIndex < targetItem.bullets.length) {
          targetItem.bullets[ch.bulletIndex] = activeText;
        }
      }
    }
  }

  return result;
}

export function BeforeAfterComparison({
  bundle,
  templateId,
  spacingMode,
  changes,
  onChangesUpdate,
  onUndoLastChange,
  canUndo,
  onRegenerateSection,
  regeneratingSection,
  onSaveTailoredResume,
  saving,
  onContinueOriginal,
  onTryAgain,
  onEditQuestions,
}: BeforeAfterComparisonProps) {
  const [desktopMode, setDesktopMode] = useState<"split" | "changes">("split");
  const [mobileTab, setMobileTab] = useState<"original" | "tailored" | "changes">("tailored");
  const [syncScroll, setSyncScroll] = useState(true);
  const [sectionFilter, setSectionFilter] = useState<string>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [overflowReport, setOverflowReport] = useState<OverflowReport | null>(null);

  const leftPaneRef = useRef<HTMLDivElement>(null);
  const rightPaneRef = useRef<HTMLDivElement>(null);
  const scrollingSourceRef = useRef<"left" | "right" | null>(null);

  const handlePaneScroll = (source: "left" | "right") => {
    if (!syncScroll) return;
    if (scrollingSourceRef.current && scrollingSourceRef.current !== source) return;
    const srcEl = source === "left" ? leftPaneRef.current : rightPaneRef.current;
    const dstEl = source === "left" ? rightPaneRef.current : leftPaneRef.current;
    if (!srcEl || !dstEl) return;

    scrollingSourceRef.current = source;
    const ratio =
      srcEl.scrollHeight > srcEl.clientHeight
        ? srcEl.scrollTop / (srcEl.scrollHeight - srcEl.clientHeight)
        : 0;
    dstEl.scrollTop = ratio * Math.max(0, dstEl.scrollHeight - dstEl.clientHeight);
    window.requestAnimationFrame(() => {
      scrollingSourceRef.current = null;
    });
  };

  const liveTailoredContent = useMemo(
    () =>
      materializeTailoredContent(
        bundle.originalContent,
        bundle.proposedContent,
        changes
      ),
    [bundle.originalContent, bundle.proposedContent, changes]
  );

  const sectionOptions = useMemo(() => {
    const unique = [...new Set(changes.map((c) => c.section))];
    return ["all", ...unique];
  }, [changes]);

  const filteredChanges = useMemo(
    () =>
      sectionFilter === "all"
        ? changes
        : changes.filter((c) => c.section === sectionFilter),
    [changes, sectionFilter]
  );

  const acceptedCount = changes.filter(
    (c) => c.status === "accepted" || c.status === "edited"
  ).length;

  const setChangeStatus = (id: string, status: TailoringChange["status"]) => {
    const prev = structuredClone(changes);
    const next = changes.map((c) => (c.id === id ? { ...c, status } : c));
    onChangesUpdate(next, prev);
  };

  const handleBulkStatus = (status: "accepted" | "rejected") => {
    const prev = structuredClone(changes);
    const next = changes.map((c) => ({ ...c, status }));
    onChangesUpdate(next, prev);
  };

  const saveEdit = (id: string) => {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    const prev = structuredClone(changes);
    const next = changes.map((c) =>
      c.id === id ? { ...c, editedText: trimmed, status: "edited" as const } : c
    );
    onChangesUpdate(next, prev);
    setEditingId(null);
  };

  const renderChangeCard = (ch: TailoringChange) => {
    const badge = ACTION_BADGE[ch.action];
    const BadgeIcon = badge.icon;
    const isEditing = editingId === ch.id;
    const currentText =
      ch.status === "edited" && ch.editedText
        ? ch.editedText
        : ch.proposedText ?? "";
    const diffPreview =
      ch.action === "rewrite" && ch.originalText
        ? computeWordDiff(ch.originalText, currentText)
        : null;

    return (
      <article
        key={ch.id}
        className="space-y-2.5 rounded-2xl border border-border bg-surface p-4 shadow-2xs dark:border-white/[0.08] dark:bg-[#14141B]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
            >
              <BadgeIcon aria-hidden="true" className="h-3 w-3" />
              <span>{badge.label}</span>
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              {ch.section}
              {ch.bulletIndex !== null && ch.bulletIndex !== undefined
                ? ` · Bullet #${ch.bulletIndex + 1}`
                : ""}
            </span>
          </div>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
              ch.status === "accepted" || ch.status === "edited"
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                : ch.status === "rejected"
                  ? "bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300"
                  : "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
            }`}
          >
            {ch.status}
          </span>
        </div>

        {/* Inline compact word-level diff when rewriting text */}
        {diffPreview && !isEditing ? (
          <div className="rounded-xl border border-border/80 bg-canvas/55 p-3 text-xs leading-relaxed dark:border-white/[0.08] dark:bg-[#0B0B0F]/65">
            {diffPreview.tokens.map((tok, idx) =>
              tok.kind === "added" ? (
                <ins
                  key={idx}
                  className="rounded bg-emerald-100 px-0.5 font-medium text-emerald-950 no-underline dark:bg-emerald-500/25 dark:text-emerald-200"
                >
                  {tok.text}
                </ins>
              ) : tok.kind === "removed" ? (
                <del
                  key={idx}
                  className="rounded bg-rose-100 px-0.5 text-rose-900 line-through dark:bg-rose-500/25 dark:text-rose-200"
                >
                  {tok.text}
                </del>
              ) : (
                <span key={idx}>{tok.text}</span>
              )
            )}
          </div>
        ) : !isEditing ? (
          <div className="space-y-1 text-xs">
            {ch.originalText ? (
              <p className="rounded-lg border border-border/70 bg-canvas/60 px-3 py-1.5 text-ink-muted dark:border-white/[0.08]">
                <strong className="text-ink">Original:</strong> {ch.originalText}
              </p>
            ) : null}
            {currentText ? (
              <p className="rounded-lg border border-emerald-200/70 bg-emerald-50/50 px-3 py-1.5 font-medium text-emerald-950 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
                <strong className="font-semibold">Tailored:</strong> {currentText}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="space-y-2">
            <textarea
              rows={3}
              aria-label={`Edit change for ${ch.section}`}
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              className="w-full rounded-xl border border-accent bg-surface px-3 py-2 text-xs leading-relaxed text-ink focus:outline-none dark:border-emerald-400 dark:bg-[#0B0B0F]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="min-h-9 rounded-lg border border-border px-3 text-xs font-semibold text-ink-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => saveEdit(ch.id)}
                className="min-h-9 rounded-lg bg-[#34D399] px-3 text-xs font-semibold text-[#052e16] hover:bg-[#10b981]"
              >
                Save edit
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
          <span>
            <strong className="text-ink">Reason:</strong> {ch.reason}
          </span>
          {ch.evidenceIds.length > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-canvas px-1.5 py-0.5 font-mono text-[10px] ring-1 ring-border dark:bg-[#0B0B0F] dark:ring-white/10">
              <Link2 aria-hidden="true" className="h-2.5 w-2.5" />
              {ch.evidenceIds.length} verified source(s)
            </span>
          ) : null}
        </div>

        {!isEditing ? (
          <div className="flex flex-wrap gap-2 pt-0.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => setChangeStatus(ch.id, "accepted")}
              className={`inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition ${
                ch.status === "accepted"
                  ? "bg-emerald-600 text-white"
                  : "border border-border text-ink hover:border-emerald-400"
              }`}
            >
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
              Accept
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setChangeStatus(ch.id, "rejected")}
              className={`inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition ${
                ch.status === "rejected"
                  ? "bg-rose-600 text-white"
                  : "border border-border text-ink-muted hover:border-rose-300"
              }`}
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
              Reject
            </button>
            {ch.action === "rewrite" ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setEditingId(ch.id);
                  setEditDraft(ch.editedText ?? ch.proposedText ?? ch.originalText ?? "");
                }}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-semibold text-ink-muted hover:border-accent hover:text-accent"
              >
                <Edit3 aria-hidden="true" className="h-3.5 w-3.5" />
                Edit
              </button>
            ) : null}
          </div>
        ) : null}
      </article>
    );
  };

  if (bundle.generationStatus === "no_meaningful_change") {
    return (
      <section className="mx-auto max-w-2xl space-y-4 rounded-3xl border border-amber-300 bg-surface p-6 shadow-sm dark:border-amber-500/35 dark:bg-[#14141B]">
        <div className="flex items-start gap-3">
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
          />
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-bold text-ink">
              {bundle.statusMessage}
            </h2>
            <p className="text-sm text-ink-muted">
              No artificial synonyms or fabricated claims were inserted into your resume. Choose how you would like to proceed:
            </p>
            {bundle.meaningfulChangeSummary.noOpReasons.length > 0 ? (
              <ul className="list-disc space-y-0.5 pl-4 text-xs text-ink-muted">
                {bundle.meaningfulChangeSummary.noOpReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={onEditQuestions}
            className="inline-flex min-h-11 items-center rounded-xl bg-[#34D399] px-4 text-xs font-semibold text-[#052e16] hover:bg-[#10b981]"
          >
            Add relevant details
          </button>
          <button
            type="button"
            onClick={onTryAgain}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-accent dark:border-white/10"
          >
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            Try again
          </button>
          <button
            type="button"
            onClick={onContinueOriginal}
            className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-xs font-semibold text-ink-muted hover:text-ink dark:border-white/10"
          >
            Continue with original content
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {/* Status Banner & Warnings */}
      {bundle.warnings.length > 0 ? (
        <div
          role="status"
          className="space-y-1.5 rounded-2xl border border-amber-300/80 bg-amber-50/85 px-4 py-3 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200"
        >
          <p className="font-semibold">{bundle.statusMessage}</p>
          <ul className="list-disc space-y-0.5 pl-4">
            {bundle.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Comparison Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3.5 shadow-2xs dark:border-white/[0.08] dark:bg-[#14141B]">
        <div className="flex flex-wrap items-center gap-2">
          {/* Mobile Segmented Control */}
          <div
            role="tablist"
            aria-label="Mobile resume comparison views"
            className="inline-flex rounded-xl border border-border bg-canvas p-1 lg:hidden dark:border-white/10 dark:bg-[#0B0B0F]"
          >
            {(["original", "tailored", "changes"] as const).map((tab) => (
              <button
                key={tab}
                role="tab"
                type="button"
                aria-selected={mobileTab === tab}
                onClick={() => setMobileTab(tab)}
                className={`min-h-9 rounded-lg px-3 text-xs font-semibold capitalize transition ${
                  mobileTab === tab
                    ? "bg-surface text-ink shadow-2xs dark:bg-[#1B1B24]"
                    : "text-ink-muted"
                }`}
              >
                {tab === "changes" ? `Changes (${changes.length})` : tab}
              </button>
            ))}
          </div>

          {/* Desktop View Mode Toggle */}
          <div
            role="tablist"
            aria-label="Desktop comparison layout"
            className="hidden rounded-xl border border-border bg-canvas p-1 lg:inline-flex dark:border-white/10 dark:bg-[#0B0B0F]"
          >
            <button
              role="tab"
              type="button"
              aria-selected={desktopMode === "split"}
              onClick={() => setDesktopMode("split")}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition ${
                desktopMode === "split"
                  ? "bg-surface text-ink shadow-2xs dark:bg-[#1B1B24]"
                  : "text-ink-muted"
              }`}
            >
              Side-by-side compare
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={desktopMode === "changes"}
              onClick={() => setDesktopMode("changes")}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition ${
                desktopMode === "changes"
                  ? "bg-surface text-ink shadow-2xs dark:bg-[#1B1B24]"
                  : "text-ink-muted"
              }`}
            >
              Changes only ({changes.length})
            </button>
          </div>

          {desktopMode === "split" ? (
            <label className="hidden cursor-pointer items-center gap-1.5 rounded-xl border border-border px-2.5 py-1.5 text-xs font-medium text-ink-muted lg:inline-flex dark:border-white/10">
              <input
                type="checkbox"
                checked={syncScroll}
                onChange={(e) => setSyncScroll(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#34D399]"
              />
              <span>Sync scroll</span>
            </label>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving || changes.length === 0}
            onClick={() => handleBulkStatus("accepted")}
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-emerald-400 disabled:opacity-45 dark:border-white/10"
          >
            <CheckCheck aria-hidden="true" className="h-3.5 w-3.5 text-emerald-600" />
            Accept all ({changes.length})
          </button>
          <button
            type="button"
            disabled={saving || changes.length === 0}
            onClick={() => handleBulkStatus("rejected")}
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink-muted hover:text-ink disabled:opacity-45 dark:border-white/10"
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            Restore original
          </button>
          {canUndo ? (
            <button
              type="button"
              disabled={saving}
              onClick={onUndoLastChange}
              className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink-muted hover:text-ink dark:border-white/10"
            >
              Undo
            </button>
          ) : null}
          <button
            type="button"
            disabled={saving}
            onClick={() => onSaveTailoredResume(liveTailoredContent)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#34D399] px-4 text-xs font-semibold text-[#052e16] shadow-xs transition hover:bg-[#10b981] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Save aria-hidden="true" className="h-3.5 w-3.5" />
            <span>
              {saving
                ? "Saving independent resume..."
                : `Save tailored resume (${acceptedCount} active change${acceptedCount === 1 ? "" : "s"})`}
            </span>
          </button>
        </div>
      </div>

      {/* Section Nav + Regenerate Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {sectionOptions.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setSectionFilter(sec)}
              className={`min-h-8 rounded-full border px-3 text-xs font-semibold capitalize transition ${
                sectionFilter === sec
                  ? "border-accent bg-accent-soft text-accent dark:border-emerald-400/40 dark:text-emerald-300"
                  : "border-border bg-surface text-ink-muted hover:text-ink dark:border-white/10"
              }`}
            >
              {sec === "all" ? `All sections (${changes.length})` : sec}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-ink-muted">Regenerate:</span>
          {(["summary", "experience", "projects", "skills"] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={Boolean(regeneratingSection) || saving}
              onClick={() => onRegenerateSection(sec)}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-[11px] font-semibold capitalize text-ink-muted hover:text-ink disabled:opacity-45 dark:border-white/10"
            >
              <RefreshCw
                aria-hidden="true"
                className={`h-3 w-3 ${regeneratingSection === sec ? "animate-spin" : ""}`}
              />
              {sec}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Comparison / Mobile Single View */}
      <div
        className={`grid min-w-0 gap-4 ${
          desktopMode === "split" ? "lg:grid-cols-12" : "lg:grid-cols-1"
        }`}
      >
        {/* Side-by-Side Document Panes */}
        <div
          className={`${
            desktopMode === "split" ? "lg:col-span-8" : "hidden"
          } grid min-w-0 gap-4 lg:grid-cols-2`}
        >
          {/* Original Resume Pane */}
          <div
            className={`${
              mobileTab === "original" ? "block" : "hidden lg:block"
            } min-w-0 rounded-3xl border border-border bg-surface p-3 dark:border-white/[0.08] dark:bg-[#14141B]`}
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted dark:border-white/10">
                Original Base Snapshot
              </span>
              <span className="text-[11px] text-ink-muted">Unchanged reference</span>
            </div>
            <div
              ref={leftPaneRef}
              onScroll={() => handlePaneScroll("left")}
              className="studio-desk-bg rb-thin-scroll max-h-[680px] overflow-y-auto rounded-2xl border border-border/70 p-2.5 dark:border-white/[0.06]"
            >
              <ResumeRenderer
                templateId={templateId}
                spacingMode={spacingMode}
                content={bundle.originalContent}
                interactiveLinks={false}
                headingTag="h2"
              />
            </div>
          </div>

          {/* Live Tailored Preview Pane */}
          <div
            className={`${
              mobileTab === "tailored" ? "block" : "hidden lg:block"
            } min-w-0 rounded-3xl border border-emerald-300/70 bg-surface p-3 dark:border-emerald-500/30 dark:bg-[#14141B]`}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                Tailored Resume (Live)
              </span>
              <FitStatusBadge metrics={overflowReport?.metrics} />
            </div>
            <div
              ref={rightPaneRef}
              onScroll={() => handlePaneScroll("right")}
              className="studio-desk-bg rb-thin-scroll max-h-[680px] overflow-y-auto rounded-2xl border border-border/70 p-2.5 dark:border-white/[0.06]"
            >
              <ResumeRenderer
                templateId={templateId}
                spacingMode={spacingMode}
                content={liveTailoredContent}
                interactiveLinks={false}
                headingTag="h2"
                onOverflowChange={setOverflowReport}
              />
            </div>
          </div>
        </div>

        {/* Changes Inspection Rail / Mobile Changes View */}
        <div
          className={`${
            desktopMode === "split" ? "lg:col-span-4" : "max-w-4xl mx-auto w-full"
          } ${
            mobileTab === "changes" ? "block" : "hidden lg:block"
          } min-w-0 space-y-3`}
        >
          <div className="flex items-center justify-between px-1">
            <h3 className="font-display text-sm font-bold text-ink">
              Proposed changes &amp; reasons
            </h3>
            <span className="text-xs tabular-nums text-ink-muted">
              {filteredChanges.length} item(s)
            </span>
          </div>
          <div className="rb-thin-scroll max-h-[700px] space-y-3 overflow-y-auto pr-1">
            {filteredChanges.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-6 text-center text-xs text-ink-muted">
                No changes recorded for this section filter.
              </div>
            ) : (
              filteredChanges.map(renderChangeCard)
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

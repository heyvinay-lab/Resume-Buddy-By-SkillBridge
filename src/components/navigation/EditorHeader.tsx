"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  Monitor,
  Moon,
  MoreHorizontal,
  PenLine,
  Printer,
  Redo2,
  Settings2,
  Share2,
  Sun,
  Trash2,
  Undo2,
  UserRound,
} from "lucide-react";
import { AccountMenu } from "@/components/navigation/AccountMenu";
import { useTheme } from "@/components/theme/ThemeProvider";
import type { SaveStatusPresentation } from "@/lib/resume/draft-controller";
import type { TailoredResume } from "@/types/resume";

export type EditorView =
  | "content"
  | "design"
  | "suggestions"
  | "analysis"
  | "preview";
export type SaveStatus =
  | "saved"
  | "pending"
  | "local"
  | "offline"
  | "saving"
  | "retrying"
  | "failed"
  | "conflict"
  | "reauth";

interface EditorHeaderProps {
  draft: TailoredResume;
  status: SaveStatus;
  statusPresentation?: SaveStatusPresentation;
  error?: string;
  view: EditorView;
  canUndo: boolean;
  canRedo: boolean;
  copying: boolean;
  deleting?: boolean;
  exportingPdf?: boolean;
  onChange: (patch: Partial<TailoredResume>) => void;
  onFlush: () => Promise<unknown> | void;
  onUndo: () => void;
  onRedo: () => void;
  onViewChange: (view: EditorView) => void;
  onOpenShare: () => void;
  onExportPdf: () => void;
  onExportDocx?: () => void;
  onDuplicate: () => void;
  onDelete?: () => void;
  onReviewConflict?: () => void;
}

const ghostIconBtn =
  "inline-flex h-9 w-9 items-center justify-center rounded-full border border-transparent bg-transparent text-ink-muted transition-colors duration-150 hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/[0.06] dark:hover:text-emerald-300";

const outlineActionBtn =
  "rb-liquid-glass-button min-h-11 sm:min-h-9 items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold text-ink transition-[background-color,border-color,transform] duration-150 hover:text-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-45 dark:hover:text-emerald-300";

export function EditorHeader({
  draft,
  status,
  statusPresentation,
  error,
  canUndo,
  canRedo,
  copying,
  deleting = false,
  exportingPdf = false,
  onChange,
  onFlush,
  onUndo,
  onRedo,
  onViewChange,
  onOpenShare,
  onExportPdf,
  onExportDocx,
  onDuplicate,
  onDelete,
  onReviewConflict,
}: EditorHeaderProps) {
  const [overflowOpen, setOverflowOpen] = useState(false);
  const { theme, setTheme } = useTheme();

  const overflowContainerRef = useRef<HTMLDivElement>(null);
  const overflowTriggerRef = useRef<HTMLButtonElement>(null);
  const overflowMenuId = useId();

  useEffect(() => {
    if (!overflowOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        overflowContainerRef.current &&
        !overflowContainerRef.current.contains(target)
      ) {
        setOverflowOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOverflowOpen(false);
      overflowTriggerRef.current?.focus();
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [overflowOpen]);

  const statusMeta = {
    saved: {
      text: "All changes saved",
      shortText: "Saved",
      tone: "text-ink-muted",
    },
    pending: {
      text: "Saving…",
      shortText: "Saving…",
      tone: "text-ink-muted",
    },
    local: {
      text: "Saved on this device",
      shortText: "Device",
      tone: "text-amber-700 dark:text-amber-300",
    },
    offline: {
      text: "Offline — changes pending",
      shortText: "Offline",
      tone: "text-amber-700 dark:text-amber-300",
    },
    saving: {
      text: "Saving…",
      shortText: "Saving…",
      tone: "text-ink-muted",
    },
    retrying: {
      text: "Reconnecting…",
      shortText: "Retry…",
      tone: "text-amber-700 dark:text-amber-300",
    },
    failed: {
      text: "Couldn't save changes",
      shortText: "Retry",
      tone: "text-rose-700 dark:text-rose-300",
    },
    conflict: {
      text: "Newer version available",
      shortText: "Conflict",
      tone: "text-rose-700 dark:text-rose-300",
    },
    reauth: {
      text: "Sign in again to continue syncing",
      shortText: "Sign in",
      tone: "text-rose-700 dark:text-rose-300",
    },
  }[status];

  const toneClass = (tone: SaveStatusPresentation["tone"]) =>
    tone === "danger"
      ? "text-rose-700 dark:text-rose-300"
      : tone === "warn"
        ? "text-amber-700 dark:text-amber-300"
        : "text-ink-muted";

  const presentation: SaveStatusPresentation = statusPresentation ?? {
    legacyStatus: status,
    text: statusMeta.text,
    shortText: statusMeta.shortText,
    detail: error || statusMeta.text,
    tone:
      status === "failed" || status === "conflict" || status === "reauth"
        ? "danger"
        : status === "local" || status === "offline" || status === "retrying"
          ? "warn"
          : status === "saved"
            ? "ok"
            : "neutral",
    showReauthLink: status === "reauth",
    showRetryButton: status === "failed" || status === "reauth",
    showSaveNowButton: status === "pending" || status === "local" || status === "offline",
    showConflictActions: status === "conflict",
    showSpinner: status === "saving" || status === "retrying",
  };
  const statusTone = toneClass(presentation.tone);

  return (
    <header className="sticky top-0 z-40 shrink-0 pointer-events-none px-2.5 pt-2 sm:px-4 sm:pt-3.5 print:hidden">
      <a
        href="#editor-workspace"
        className="sr-only pointer-events-auto rounded-full rb-liquid-glass border px-4 py-2 text-xs font-semibold text-ink focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50"
      >
        Skip to editor
      </a>

      <div className="rb-liquid-glass pointer-events-auto mx-auto flex h-14 min-h-14 max-w-[1680px] flex-nowrap items-center justify-between gap-1.5 rounded-full border px-2 backdrop-blur-md transition-[background-color,border-color] duration-150 sm:h-[58px] sm:min-h-[58px] sm:gap-2 sm:px-4">
        {/* Left: Compact Back Button (>=44px mobile touch area) */}
        <div className="flex shrink-0 items-center">
          <Link
            href="/dashboard"
            aria-label="Back to My Resumes"
            title="Back to My Resumes"
            onClick={(event) => {
              if (
                presentation.legacyStatus !== "saved" &&
                !window.confirm(
                  "This resume has unsaved changes. Leave it open until saving finishes, or leave now?"
                )
              ) {
                event.preventDefault();
              }
            }}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-transparent bg-transparent text-xs font-semibold text-ink-muted transition-colors duration-150 hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 lg:h-9 lg:w-auto lg:px-3 dark:hover:bg-white/[0.06]"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="hidden lg:inline">My Resumes</span>
          </Link>
        </div>

        {/* Center/Left-adjacent: Single-line Editable Title + Quiet Status */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5 lg:gap-3">
          <div className="group/title relative flex min-w-0 flex-1 items-center md:max-w-md">
            <input
              type="text"
              maxLength={200}
              aria-label="Resume name"
              title={draft.title}
              value={draft.title}
              onChange={(event) => onChange({ title: event.target.value })}
              placeholder="Untitled resume"
              className="h-10 sm:h-9 w-full min-w-0 truncate focus:text-clip rounded-lg border border-transparent bg-transparent pr-2 sm:pr-7 pl-1.5 sm:pl-2 font-display text-base sm:text-sm font-bold text-ink transition-colors duration-150 hover:border-border/80 hover:bg-canvas/70 focus:border-accent/50 focus:bg-canvas/70 focus:outline-none dark:hover:border-white/[0.1] dark:hover:bg-white/[0.04] dark:focus:border-emerald-400/50 dark:focus:bg-white/[0.04]"
            />
            <PenLine
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 hidden h-3.5 w-3.5 shrink-0 text-ink-muted/70 opacity-0 transition-opacity duration-150 group-hover/title:opacity-100 group-focus-within/title:opacity-100 sm:block"
            />
            <span className="absolute top-full hidden w-full break-words rounded-lg bg-surface p-2 text-xs shadow-md max-sm:group-focus-within/title:block">{draft.title}</span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {presentation.showReauthLink || presentation.showRetryButton || presentation.showConflictActions ? (
              <span
                role="status"
                aria-label={presentation.detail}
                title={presentation.detail}
                className="inline-flex shrink-0 items-center gap-1"
              >
                {presentation.showReauthLink ? (
                  <>
                    <AlertTriangle aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 ${statusTone}`} />
                    <span className={`sr-only xl:not-sr-only xl:max-w-[280px] xl:truncate xl:text-[11px] xl:font-medium ${statusTone}`}>
                      {presentation.text}
                    </span>
                    <a
                      href="/sign-in"
                      target="_blank"
                      rel="noreferrer"
                      className={`inline-flex h-8 sm:h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-[11px] font-semibold underline underline-offset-2 transition-colors hover:bg-rose-50 dark:hover:bg-rose-500/15 ${statusTone}`}
                    >
                      <span>Sign in</span>
                    </a>
                  </>
                ) : presentation.showConflictActions ? (
                  <>
                    <AlertTriangle aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 ${statusTone}`} />
                    <span className={`sr-only sm:not-sr-only xl:hidden whitespace-nowrap text-[11px] font-medium ${statusTone}`}>
                      {presentation.shortText}
                    </span>
                    <span className={`hidden xl:inline whitespace-nowrap text-[11px] font-medium ${statusTone}`}>
                      {presentation.text}
                    </span>
                  </>
                ) : null}
                {presentation.showRetryButton ? (
                  <button
                    type="button"
                    onClick={() => void onFlush()}
                    className={`inline-flex h-8 sm:h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-[11px] font-semibold transition-colors hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:hover:bg-rose-500/15 ${statusTone}`}
                  >
                    {!presentation.showReauthLink && !presentation.showConflictActions ? (
                      <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                    ) : null}
                    <span className="sr-only sm:not-sr-only xl:hidden">
                      {presentation.showReauthLink || presentation.showConflictActions
                        ? "Retry"
                        : presentation.shortText}
                    </span>
                    <span className="hidden xl:inline">
                      {presentation.showReauthLink || presentation.showConflictActions
                        ? "Retry sync"
                        : presentation.text}
                    </span>
                  </button>
                ) : null}
              </span>
            ) : (
              <span
                role="status"
                aria-label={presentation.detail}
                title={presentation.detail}
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] font-medium ${statusTone}`}
              >
                {presentation.legacyStatus === "saved" ? (
                  <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : presentation.showSpinner ? (
                  <Loader2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 animate-spin" />
                ) : (
                  <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                )}
                <span className="sr-only sm:not-sr-only xl:hidden">{presentation.shortText}</span>
                <span className="hidden xl:inline">{presentation.text}</span>
              </span>
            )}

            {presentation.showSaveNowButton ? (
              <button
                type="button"
                onClick={() => void onFlush()}
                className="hidden sm:inline-flex h-7 shrink-0 items-center rounded-md px-2 text-[11px] font-semibold text-accent transition-colors duration-150 hover:bg-accent-soft dark:text-emerald-300 dark:hover:bg-white/[0.06]"
              >
                Save now
              </button>
            ) : null}
            {presentation.showConflictActions ? (
              <div className="flex shrink-0 items-center gap-1">
                {onReviewConflict ? (
                  <button
                    type="button"
                    onClick={onReviewConflict}
                    className="inline-flex h-8 sm:h-7 shrink-0 items-center rounded-md border border-rose-300/60 bg-rose-50/70 px-2 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200"
                  >
                    Review
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          "Reload the saved version and discard unsaved edits in this tab?"
                        )
                      ) {
                        window.location.reload();
                      }
                    }}
                    className="inline-flex h-8 sm:h-7 shrink-0 items-center rounded-md px-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/15"
                  >
                    Reload
                  </button>
                )}
                <button
                  type="button"
                  disabled={copying}
                  onClick={onDuplicate}
                  title="Save your edits as a separate independent resume"
                  className="hidden sm:inline-flex h-7 shrink-0 items-center rounded-md border border-rose-300/60 bg-rose-50/70 px-2 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200"
                >
                  Save copy
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right: History + Share + Export PDF + Account (sm+) + Overflow */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {/* Ghost Undo / Redo */}
          <div className="hidden items-center gap-0.5 lg:flex">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              aria-label="Undo"
              aria-keyshortcuts="Control+Z Meta+Z"
              title="Undo last change (Ctrl+Z)"
              className={ghostIconBtn}
            >
              <Undo2 aria-hidden="true" className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              aria-label="Redo"
              aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"
              title="Redo change (Ctrl+Shift+Z)"
              className={ghostIconBtn}
            >
              <Redo2 aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          {/* Share (lightweight outline) */}
          <button
            type="button"
            onClick={onOpenShare}
            aria-label="Share"
            title="Share and publication controls"
            className={`hidden sm:inline-flex ${outlineActionBtn} w-9 px-0 xl:w-auto xl:px-3`}
          >
            <Share2 aria-hidden="true" className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Share</span>
          </button>

          {/* Export PDF (sole solid high-contrast CTA) */}
          <button
            type="button"
            disabled={exportingPdf}
            onClick={onExportPdf}
            title="Print or Save as PDF"
            className="inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-ink shadow-[var(--shadow-surface)] transition-[background-color,transform] duration-150 hover:bg-primary-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-wait disabled:opacity-75 sm:px-3.5 lg:px-4"
          >
            {exportingPdf ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 animate-spin" />
            ) : (
              <Printer aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="lg:hidden">
              {exportingPdf ? "PDF…" : (
                <>
                  <span className="sr-only">Save as </span>
                  PDF
                </>
              )}
            </span>
            <span className="hidden lg:inline">
              {exportingPdf ? "Preparing PDF…" : "Print / Save as PDF"}
            </span>
          </button>

          <div className="hidden sm:block">
            <AccountMenu
              compact
              borderless
              onOpenTemplates={() => onViewChange("design")}
            />
          </div>

          {/* Document Utilities Overflow Menu */}
          <div ref={overflowContainerRef} className="relative">
            <button
              ref={overflowTriggerRef}
              type="button"
              onClick={() => setOverflowOpen((prev) => !prev)}
              aria-label="More editor actions"
              aria-haspopup="menu"
              aria-expanded={overflowOpen}
              aria-controls={overflowOpen ? overflowMenuId : undefined}
              title="More editor actions"
              className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-transparent bg-transparent text-ink-muted transition-colors duration-150 hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:hover:bg-white/[0.06] dark:hover:text-emerald-300"
            >
              <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
            </button>

            {overflowOpen ? (
              <div
                id={overflowMenuId}
                role="menu"
                aria-label="More editor actions"
                className="absolute right-0 z-50 mt-2.5 w-60 rounded-2xl border border-border bg-elevated p-2 shadow-xl dark:border-white/[0.1] dark:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)]"
              >
                <div className="space-y-0.5 lg:hidden">
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!canUndo}
                    onClick={() => {
                      onUndo();
                      setOverflowOpen(false);
                    }}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-45"
                  >
                    <Undo2 aria-hidden="true" className="h-3.5 w-3.5" />
                    Undo
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!canRedo}
                    onClick={() => {
                      onRedo();
                      setOverflowOpen(false);
                    }}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-45"
                  >
                    <Redo2 aria-hidden="true" className="h-3.5 w-3.5" />
                    Redo
                  </button>
                  {(status === "pending" || status === "local" || status === "offline") ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOverflowOpen(false);
                        void onFlush();
                      }}
                      className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-accent hover:bg-canvas sm:hidden dark:text-emerald-300"
                    >
                      <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                      Save changes now
                    </button>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOverflowOpen(false);
                      onOpenShare();
                    }}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-ink hover:bg-canvas sm:hidden"
                  >
                    <Share2 aria-hidden="true" className="h-3.5 w-3.5" />
                    Share &amp; Publish
                  </button>
                </div>

                <div className="mt-1 space-y-0.5 border-t border-border/80 pt-1 lg:mt-0 lg:border-t-0 lg:pt-0 dark:border-white/[0.08]">
                  <button
                    type="button"
                    role="menuitem"
                    disabled={exportingPdf}
                    onClick={() => {
                      setOverflowOpen(false);
                      onExportPdf();
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-45"
                  >
                    <Printer aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                    Print Resume
                  </button>
                  {onExportDocx ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOverflowOpen(false);
                        onExportDocx();
                      }}
                      className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-ink hover:bg-canvas"
                    >
                      <FileText aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                      Download Word (.docx)
                    </button>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={copying}
                    onClick={() => {
                      setOverflowOpen(false);
                      onDuplicate();
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-45"
                  >
                    <Copy aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                    Duplicate resume
                  </button>
                  <Link
                    href="/profile"
                    role="menuitem"
                    onClick={() => setOverflowOpen(false)}
                    className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-ink hover:bg-canvas"
                  >
                    <UserRound aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                    Career Profile
                  </Link>
                  <Link
                    href="/settings"
                    role="menuitem"
                    onClick={() => setOverflowOpen(false)}
                    className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-ink hover:bg-canvas sm:hidden"
                  >
                    <Settings2 aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                    Account Settings
                  </Link>
                </div>

                {/* Mobile Appearance Selector inside Overflow Menu (eliminates header crowding) */}
                <div className="mt-1.5 border-t border-border/80 pt-2 sm:hidden dark:border-white/[0.08]">
                  <span className="block px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    Appearance
                  </span>
                  <div className="grid grid-cols-3 gap-1 px-1" role="group" aria-label="Appearance mode">
                    {([
                      ["light", "Light", Sun],
                      ["dark", "Dark", Moon],
                      ["system", "Auto", Monitor],
                    ] as const).map(([val, label, Icon]) => {
                      const active = theme === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setTheme(val)}
                          aria-pressed={active}
                          className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition ${
                            active
                              ? "bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300"
                              : "text-ink-muted hover:bg-canvas hover:text-ink"
                          }`}
                        >
                          <Icon aria-hidden="true" className="h-3 w-3" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {onDelete ? (
                  <div className="mt-1.5 border-t border-border/80 pt-1.5 dark:border-white/[0.08]">
                    <button
                      type="button"
                      role="menuitem"
                      disabled={deleting}
                      onClick={() => {
                        setOverflowOpen(false);
                        onDelete();
                      }}
                      className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-45 dark:text-rose-300 dark:hover:bg-rose-500/15"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                      Delete resume
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}

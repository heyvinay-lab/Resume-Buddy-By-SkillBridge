"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Eye,
  FileText,
  Gauge,
  Loader2,
  MoreHorizontal,
  PenLine,
  Printer,
  Redo2,
  Settings2,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  UserRound,
} from "lucide-react";
import { AccountMenu } from "@/components/navigation/AccountMenu";
import { ThemeSwitcher } from "@/components/navigation/ThemeSwitcher";
import { inputClass } from "@/components/resumes/ResumeFields";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { DEFAULT_RESUME_LAYOUT } from "@/lib/resume/document";
import type {
  ResumeLayout,
  ResumeTemplateId,
  SpacingMode,
  TailoredResume,
} from "@/types/resume";

export type EditorView = "content" | "suggestions" | "analysis" | "preview";
export type SaveStatus = "saved" | "pending" | "saving" | "failed" | "conflict";

interface EditorHeaderProps {
  draft: TailoredResume;
  status: SaveStatus;
  error?: string;
  view: EditorView;
  canUndo: boolean;
  canRedo: boolean;
  copying: boolean;
  onChange: (patch: Partial<TailoredResume>) => void;
  onFlush: () => Promise<unknown> | void;
  onUndo: () => void;
  onRedo: () => void;
  onViewChange: (view: EditorView) => void;
  onOpenShare: () => void;
  onExportPdf: () => void;
  onDuplicate: () => void;
}

const iconBtn =
  "inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-ink transition-colors duration-150 hover:border-accent/40 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.1] dark:bg-elevated dark:hover:text-purple-300";

const toolbarBtnStyle =
  "min-h-9 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors duration-150 hover:border-accent/40 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/[0.1] dark:bg-elevated dark:hover:text-purple-300";

export function EditorHeader({
  draft,
  status,
  error,
  view,
  canUndo,
  canRedo,
  copying,
  onChange,
  onFlush,
  onUndo,
  onRedo,
  onViewChange,
  onOpenShare,
  onExportPdf,
  onDuplicate,
}: EditorHeaderProps) {
  const [designOpen, setDesignOpen] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);

  const designContainerRef = useRef<HTMLDivElement>(null);
  const designTriggerRef = useRef<HTMLButtonElement>(null);
  const overflowContainerRef = useRef<HTMLDivElement>(null);
  const overflowTriggerRef = useRef<HTMLButtonElement>(null);

  const designPopoverId = useId();
  const overflowMenuId = useId();

  useEffect(() => {
    if (!designOpen && !overflowOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        designOpen &&
        designContainerRef.current &&
        !designContainerRef.current.contains(target)
      ) {
        setDesignOpen(false);
      }
      if (
        overflowOpen &&
        overflowContainerRef.current &&
        !overflowContainerRef.current.contains(target)
      ) {
        setOverflowOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (overflowOpen) {
        event.preventDefault();
        setOverflowOpen(false);
        overflowTriggerRef.current?.focus();
      } else if (designOpen) {
        event.preventDefault();
        setDesignOpen(false);
        if (designTriggerRef.current && designTriggerRef.current.offsetParent !== null) {
          designTriggerRef.current.focus();
        } else {
          overflowTriggerRef.current?.focus();
        }
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [designOpen, overflowOpen]);

  const layout = draft.tailored_content.layout ?? DEFAULT_RESUME_LAYOUT;
  const updateLayout = (patch: Partial<ResumeLayout>) =>
    onChange({
      tailored_content: {
        ...draft.tailored_content,
        layout: { ...layout, ...patch },
      },
    });

  const statusMeta = {
    saved: {
      text: "All changes saved",
      shortText: "Saved",
      tone: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-500/12 dark:text-emerald-200",
    },
    pending: {
      text: "Unsaved changes",
      shortText: "Unsaved",
      tone: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-400/25 dark:bg-amber-500/12 dark:text-amber-200",
    },
    saving: {
      text: "Saving…",
      shortText: "Saving…",
      tone: "border-border bg-canvas text-ink-muted dark:border-white/[0.1]",
    },
    failed: {
      text: "Save failed",
      shortText: "Failed",
      tone: "border-red-200 bg-red-50 text-red-800 dark:border-red-400/25 dark:bg-red-500/12 dark:text-red-200",
    },
    conflict: {
      text: "Save conflict",
      shortText: "Conflict",
      tone: "border-red-200 bg-red-50 text-red-800 dark:border-red-400/25 dark:bg-red-500/12 dark:text-red-200",
    },
  }[status];

  const handleTemplateSelect = (templateId: ResumeTemplateId) =>
    onChange({ template_id: templateId });

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-surface/95 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#14141B]/95 print:hidden">
      <a
        href="#editor-workspace"
        className="sr-only rounded-lg bg-surface px-3 py-2 text-xs font-semibold text-ink shadow-md ring-2 ring-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to editor
      </a>

      <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-1.5 px-3 py-2 sm:min-h-16 sm:gap-2 sm:px-6 sm:py-2.5 md:flex-nowrap lg:px-8">
        {/* Left: Back to Dashboard + Autosave Status */}
        <div className="order-1 flex shrink-0 items-center gap-1 min-[360px]:gap-1.5 sm:gap-2">
          <Link
            href="/dashboard"
            aria-label="Back to My Resumes"
            title="Back to My Resumes"
            onClick={(event) => {
              if (
                status !== "saved" &&
                !window.confirm(
                  "This resume has unsaved changes. Leave it open until saving finishes, or leave now?"
                )
              ) {
                event.preventDefault();
              }
            }}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-surface px-2 text-xs font-semibold text-ink-muted transition-colors duration-150 hover:border-accent/40 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 min-[360px]:px-2.5 dark:border-white/[0.1]"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="hidden xl:inline">My Resumes</span>
          </Link>

          <div className="flex min-w-0 items-center gap-1.5">
            <span
              role="status"
              title={error || statusMeta.text}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1 text-[10px] font-semibold min-[360px]:gap-1.5 min-[360px]:px-2.5 min-[360px]:text-[11px] ${statusMeta.tone}`}
            >
              {status === "saved" ? (
                <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              ) : status === "saving" ? (
                <Loader2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : status === "failed" || status === "conflict" ? (
                <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              ) : null}
              <span className="xl:hidden">{statusMeta.shortText}</span>
              <span className="hidden xl:inline">{statusMeta.text}</span>
            </span>

            {status === "pending" ? (
              <button
                type="button"
                onClick={() => void onFlush()}
                className="inline-flex h-8 shrink-0 items-center rounded-lg border border-border bg-surface px-2 text-[11px] font-semibold text-ink transition-colors duration-150 hover:border-accent/40 hover:text-accent dark:border-white/[0.1]"
              >
                Save now
              </button>
            ) : null}
            {status === "failed" ? (
              <button
                type="button"
                onClick={() => void onFlush()}
                className="inline-flex h-8 shrink-0 items-center rounded-lg border border-red-300 bg-red-50 px-2 text-[11px] font-semibold text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200"
              >
                Retry save
              </button>
            ) : null}
            {status === "conflict" ? (
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      "Reload the saved version and discard the edits in this tab?"
                    )
                  ) {
                    window.location.reload();
                  }
                }}
                className="inline-flex h-8 shrink-0 items-center rounded-lg border border-red-300 bg-red-50 px-2 text-[11px] font-semibold text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200"
              >
                Reload
              </button>
            ) : null}
          </div>
        </div>

        {/* Center/Title: Single Unified Editable Resume Title */}
        <div className="order-3 w-full min-w-0 md:order-2 md:min-w-[130px] md:flex-1 lg:min-w-[200px] xl:max-w-sm">
          <input
            type="text"
            maxLength={200}
            aria-label="Resume name"
            value={draft.title}
            onChange={(event) => onChange({ title: event.target.value })}
            placeholder="Untitled resume"
            className="h-9 w-full min-w-0 rounded-xl border border-border/80 bg-canvas/70 px-3 font-display text-sm font-bold text-ink transition-colors duration-150 hover:border-border focus:border-accent focus:bg-surface focus:outline-none dark:border-white/[0.1] dark:bg-[#0B0B0F]"
          />
        </div>

        {/* Right: History + Design + Mode Shortcuts + Share + Export PDF + Theme + Account + Overflow */}
        <div className="order-2 flex shrink-0 items-center gap-1 min-[360px]:gap-1.5 md:order-3">
          {/* Undo / Redo */}
          <div className="hidden items-center gap-1 lg:flex">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              aria-label="Undo"
              title="Undo"
              className={iconBtn}
            >
              <Undo2 aria-hidden="true" className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              aria-label="Redo"
              title="Redo"
              className={iconBtn}
            >
              <Redo2 aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          {/* Design Controls Popover */}
          <div ref={designContainerRef} className="relative">
            <button
              ref={designTriggerRef}
              type="button"
              onClick={() => {
                setOverflowOpen(false);
                setDesignOpen((prev) => !prev);
              }}
              aria-expanded={designOpen}
              aria-controls={designOpen ? designPopoverId : undefined}
              title="Template and design controls"
              className={`hidden md:inline-flex ${toolbarBtnStyle} ${
                designOpen
                  ? "border-accent/45 bg-accent-soft/70 text-accent dark:text-purple-300"
                  : ""
              }`}
            >
              <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Design</span>
            </button>

            {designOpen ? (
              <div
                id={designPopoverId}
                role="dialog"
                aria-label="Design controls"
                className="fixed inset-x-3 top-16 z-50 rounded-2xl border border-border bg-elevated p-4 shadow-xl dark:border-white/[0.1] dark:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)] md:absolute md:inset-x-auto md:top-full md:right-0 md:mt-2 md:w-80"
              >
                <div className="mb-3 flex items-center justify-between border-b border-border/80 pb-2 dark:border-white/[0.08]">
                  <span className="font-display text-sm font-bold text-ink">
                    Template &amp; design
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDesignOpen(false);
                      designTriggerRef.current?.focus();
                    }}
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-ink-muted hover:text-ink"
                  >
                    Done
                  </button>
                </div>

                <div className="grid gap-3">
                  <label className="grid gap-1 text-xs font-semibold text-ink-muted">
                    Template
                    <select
                      className={inputClass}
                      value={draft.template_id}
                      onChange={(event) =>
                        handleTemplateSelect(event.target.value as ResumeTemplateId)
                      }
                    >
                      {TEMPLATE_REGISTRY.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="grid gap-1 text-xs font-semibold text-ink-muted">
                      Spacing
                      <select
                        className={inputClass}
                        value={draft.spacing_mode}
                        onChange={(event) =>
                          onChange({
                            spacing_mode: event.target.value as SpacingMode,
                          })
                        }
                      >
                        <option value="auto">Auto Fit</option>
                        <option value="compact">Compact</option>
                        <option value="standard">Standard</option>
                        <option value="relaxed">Relaxed</option>
                      </select>
                    </label>

                    <label className="grid gap-1 text-xs font-semibold text-ink-muted">
                      Typeface
                      <select
                        className={inputClass}
                        value={layout.font}
                        onChange={(event) =>
                          updateLayout({
                            font: event.target.value as ResumeLayout["font"],
                          })
                        }
                      >
                        <option value="default">Template default</option>
                        <option value="serif">Serif</option>
                        <option value="mono">Monospace</option>
                      </select>
                    </label>
                  </div>

                  <label className="flex items-center justify-between gap-3 text-xs font-semibold text-ink-muted">
                    <span>Accent color</span>
                    <input
                      type="color"
                      className="h-9 w-16 cursor-pointer rounded-lg border border-border bg-canvas p-0.5"
                      value={layout.accent_color}
                      onChange={(event) =>
                        updateLayout({ accent_color: event.target.value })
                      }
                    />
                  </label>

                  {(
                    [
                      ["font_size", "Type size", 9, 14, 0.5, "pt"],
                      ["margin_mm", "Page margins", 8, 25, 1, "mm"],
                      ["section_gap", "Section spacing", 6, 24, 1, "px"],
                    ] as const
                  ).map(([key, label, min, max, step, unit]) => (
                    <label
                      key={key}
                      className="grid gap-1 text-xs font-semibold text-ink-muted"
                    >
                      <span className="flex justify-between tabular-nums">
                        <span>{label}</span>
                        <span className="text-ink">
                          {layout[key]} {unit}
                        </span>
                      </span>
                      <input
                        className="h-6 accent-accent"
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={layout[key]}
                        onChange={(event) =>
                          updateLayout({ [key]: event.target.valueAsNumber })
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* ATS Analysis Entry Point */}
          <button
            type="button"
            onClick={() => onViewChange(view === "analysis" ? "content" : "analysis")}
            aria-pressed={view === "analysis"}
            aria-label="ATS & Gaps"
            title="ATS & Gaps analysis"
            className={`hidden lg:inline-flex ${toolbarBtnStyle} w-9 px-0 ${
              view === "analysis"
                ? "border-accent/45 bg-accent-soft text-accent dark:text-purple-300"
                : ""
            }`}
          >
            <Gauge aria-hidden="true" className="h-3.5 w-3.5" />
          </button>

          {/* Preview Toggle */}
          <button
            type="button"
            onClick={() => onViewChange(view === "preview" ? "content" : "preview")}
            aria-pressed={view === "preview"}
            aria-label={view === "preview" ? "Exit A4 preview" : "Preview A4 sheet"}
            title={view === "preview" ? "Back to editor" : "Preview A4 sheet"}
            className={`inline-flex ${toolbarBtnStyle} w-9 px-0 xl:w-auto xl:px-2.5 ${
              view === "preview"
                ? "border-accent/45 bg-accent-soft text-accent dark:text-purple-300"
                : ""
            }`}
          >
            {view === "preview" ? (
              <>
                <PenLine aria-hidden="true" className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Exit preview</span>
              </>
            ) : (
              <>
                <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Preview A4</span>
              </>
            )}
          </button>

          {/* Share */}
          <button
            type="button"
            onClick={onOpenShare}
            aria-label="Share"
            title="Share and publication controls"
            className={`hidden sm:inline-flex ${toolbarBtnStyle} w-9 px-0 xl:w-auto xl:px-2.5`}
          >
            <Share2 aria-hidden="true" className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Share</span>
          </button>

          {/* Export PDF */}
          <button
            type="button"
            onClick={onExportPdf}
            aria-label="Save as PDF"
            title="Save as A4 PDF"
            className="inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-accent px-2 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-purple-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 min-[360px]:px-2.5 lg:px-3"
          >
            <Printer aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span className="lg:hidden">PDF</span>
            <span className="hidden lg:inline">Save as PDF</span>
          </button>

          <div className="hidden sm:block">
            <ThemeSwitcher layoutId="editor-theme-pill" compact />
          </div>

          <div className="hidden md:block">
            <AccountMenu compact />
          </div>

          {/* Overflow Menu */}
          <div ref={overflowContainerRef} className="relative">
            <button
              ref={overflowTriggerRef}
              type="button"
              onClick={() => {
                setDesignOpen(false);
                setOverflowOpen((prev) => !prev);
              }}
              aria-label="More editor actions"
              aria-haspopup="menu"
              aria-expanded={overflowOpen}
              aria-controls={overflowOpen ? overflowMenuId : undefined}
              title="More editor actions"
              className={iconBtn}
            >
              <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
            </button>

            {overflowOpen ? (
              <div
                id={overflowMenuId}
                role="menu"
                aria-label="More editor actions"
                className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-border bg-elevated p-2 shadow-xl dark:border-white/[0.1] dark:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)]"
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
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-45"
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
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-45"
                  >
                    <Redo2 aria-hidden="true" className="h-3.5 w-3.5" />
                    Redo
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOverflowOpen(false);
                      onOpenShare();
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-ink hover:bg-canvas sm:hidden"
                  >
                    <Share2 aria-hidden="true" className="h-3.5 w-3.5" />
                    Share &amp; Publish
                  </button>
                </div>

                <div className="mt-1 space-y-0.5 border-t border-border/80 pt-1 lg:mt-0 lg:border-t-0 lg:pt-0 dark:border-white/[0.08]">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOverflowOpen(false);
                      setDesignOpen(true);
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-ink hover:bg-canvas md:hidden"
                  >
                    <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                    Template &amp; Design
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onViewChange("suggestions");
                      setOverflowOpen(false);
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-ink hover:bg-canvas"
                  >
                    <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                    AI Edits
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onViewChange("analysis");
                      setOverflowOpen(false);
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-ink hover:bg-canvas lg:hidden"
                  >
                    <Gauge aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                    ATS &amp; Gaps
                  </button>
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
                </div>

                <div className="mt-1.5 space-y-0.5 border-t border-border/80 pt-1.5 dark:border-white/[0.08]">
                  <Link
                    href="/dashboard"
                    role="menuitem"
                    onClick={() => setOverflowOpen(false)}
                    className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-ink hover:bg-canvas"
                  >
                    <FileText aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                    My Resumes
                  </Link>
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
                    className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-ink hover:bg-canvas"
                  >
                    <Settings2 aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                    Account Settings
                  </Link>
                </div>

                <div className="mt-1.5 flex items-center justify-between border-t border-border/80 px-3 pt-2 sm:hidden dark:border-white/[0.08]">
                  <span className="text-xs font-semibold text-ink-muted">Theme</span>
                  <ThemeSwitcher layoutId="editor-mobile-theme-pill" showLabel compact />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}

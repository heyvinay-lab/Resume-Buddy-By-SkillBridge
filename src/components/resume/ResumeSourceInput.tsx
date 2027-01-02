"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useId, useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertTriangle,
  ClipboardPaste,
  FileCheck2,
  FileUp,
  X,
} from "lucide-react";
import { EDITORIAL_TRANSITION, SNAPPY_SPRING } from "@/lib/motion";

export type ResumeInputTab = "paste" | "file";

export const MIN_PASTE_NON_WS_CHARS = 80;
export const MAX_CLIENT_FILE_BYTES = 4 * 1024 * 1024;

export function countNonWhitespaceChars(text: string): number {
  return text.replace(/\s+/g, "").length;
}

export function validateClientResumeFile(file: File): string | null {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();

  if (
    type.startsWith("image/") ||
    /\.(png|jpe?g|webp|gif|bmp|tiff?)$/i.test(name)
  ) {
    return "Image uploads and OCR are not supported. Upload a text-selectable .pdf or .docx file, or switch to Paste Text.";
  }

  if (name.endsWith(".doc") || type === "application/msword") {
    return "Legacy .doc files are not supported. Save as .docx or .pdf, or paste your text directly.";
  }

  const isPdf = name.endsWith(".pdf") || type === "application/pdf";
  const isDocx =
    name.endsWith(".docx") ||
    type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  if (!isPdf && !isDocx) {
    return "Unsupported file format. Please choose a .pdf or .docx resume, or paste plain text.";
  }

  if (file.size === 0) {
    return "The selected file appears empty.";
  }

  if (file.size > MAX_CLIENT_FILE_BYTES) {
    return "File exceeds the 4 MiB limit. Paste your resume text instead or trim embedded assets.";
  }

  return null;
}

interface ResumeSourceInputProps {
  mode: ResumeInputTab;
  onModeChange: (mode: ResumeInputTab) => void;
  rawText: string;
  onRawTextChange: (value: string) => void;
  selectedFile: File | null;
  onFileSelect: (file: File | null) => void;
  disabled?: boolean;
  error422?: string | null;
  onClearError422?: () => void;
  recommendedPasteBadge?: boolean;
  fileFirst?: boolean;
  fileTabLabel?: string;
  fileTabShortLabel?: string;
  pasteTabLabel?: string;
  pasteTabShortLabel?: string;
  rows?: number;
  pasteLabel?: string;
  pastePlaceholder?: string;
  layoutIdPrefix?: string;
}

export function ResumeSourceInput({
  mode,
  onModeChange,
  rawText,
  onRawTextChange,
  selectedFile,
  onFileSelect,
  disabled = false,
  error422,
  onClearError422,
  recommendedPasteBadge = true,
  fileFirst = false,
  fileTabLabel = "Upload PDF or Word (.docx)",
  fileTabShortLabel = "PDF / DOCX",
  pasteTabLabel = "Paste Everything",
  pasteTabShortLabel = "Paste Text",
  rows = 8,
  pasteLabel = "Paste full resume, LinkedIn profile, or career notes",
  pastePlaceholder = "Paste your entire resume here (contact details, summary, experience, projects, education, technical skills, certifications)...",
  layoutIdPrefix = "resume-source",
}: ResumeSourceInputProps) {
  const [dragging, setDragging] = useState(false);
  const textId = useId();
  const [localFileError, setLocalFileError] = useState<string | null>(null);

  const nonWsCount = countNonWhitespaceChars(rawText);

  const handleCandidateFile = (file: File | undefined) => {
    if (!file) return;
    setLocalFileError(null);
    onClearError422?.();

    const validationError = validateClientResumeFile(file);
    if (validationError) {
      setLocalFileError(validationError);
      onFileSelect(null);
      return;
    }

    onFileSelect(file);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    handleCandidateFile(file);
  };

  const handleDragOver = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    if (!disabled) setDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    handleCandidateFile(file);
  };

  const activeError = error422 || localFileError;

  return (
    <div className="space-y-3">
      {/* Mode Switcher Tabs */}
      <div
        role="tablist"
        aria-label="Resume input format"
        className="relative grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-canvas p-1 dark:border-white/[0.08]"
      >
        {(fileFirst ? (["file", "paste"] as const) : (["paste", "file"] as const)).map((tabKey) => {
          const active = mode === tabKey;
          const isPasteTab = tabKey === "paste";
          return (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={disabled}
              onClick={() => {
                setLocalFileError(null);
                onModeChange(tabKey);
              }}
              className={`relative z-10 flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs transition-colors ${
                active
                  ? "font-semibold text-ink"
                  : "font-medium text-ink-muted hover:text-ink"
              }`}
            >
              {active ? (
                <motion.span
                  layoutId={`${layoutIdPrefix}-mode-pill`}
                  transition={SNAPPY_SPRING}
                  className="absolute inset-0 -z-10 rounded-lg bg-surface shadow-xs ring-1 ring-border/70 dark:bg-elevated dark:ring-white/10"
                />
              ) : null}
              {isPasteTab ? (
                <ClipboardPaste className="h-3.5 w-3.5 shrink-0 text-accent dark:text-emerald-300" />
              ) : (
                <FileUp className="h-3.5 w-3.5 shrink-0 text-accent dark:text-emerald-300" />
              )}
              <span className="truncate sm:hidden">
                {isPasteTab ? pasteTabShortLabel : fileTabShortLabel}
              </span>
              <span className="hidden truncate sm:inline">
                {isPasteTab ? pasteTabLabel : fileTabLabel}
              </span>
              {isPasteTab && recommendedPasteBadge ? (
                <span className="hidden rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent dark:text-emerald-300 sm:inline-block">
                  Recommended
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Inline Rejection / Scanned File Callout */}
      {activeError ? (
        <div className="space-y-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <p className="leading-relaxed font-medium">{activeError}</p>
          </div>
          {mode === "file" ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setLocalFileError(null);
                  onClearError422?.();
                  onModeChange("paste");
                }}
                className="rounded-lg bg-amber-900 px-3 py-1.5 font-semibold text-white hover:bg-amber-950 dark:bg-amber-500/30 dark:text-amber-100 dark:hover:bg-amber-500/40"
              >
                Switch to Paste Text
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocalFileError(null);
                  onClearError422?.();
                }}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-950 dark:border-amber-500/30 dark:bg-[#1B1B24] dark:text-amber-200"
              >
                Dismiss
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Tab Panel */}
      <AnimatePresence mode="wait" initial={false}>
        {mode === "paste" ? (
          <motion.div
            key="paste-panel"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={EDITORIAL_TRANSITION}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor={textId} className="text-xs font-medium text-ink-muted">
                {pasteLabel}
              </label>
              <span
                className={
                  nonWsCount >= MIN_PASTE_NON_WS_CHARS
                    ? "text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-300"
                    : "text-xs tabular-nums text-ink-muted"
                }
              >
                {nonWsCount} / {MIN_PASTE_NON_WS_CHARS} min chars
              </span>
            </div>
            <textarea
              id={textId}
              maxLength={40_000}
              rows={rows}
              disabled={disabled}
              value={rawText}
              onChange={(e) => {
                onClearError422?.();
                onRawTextChange(e.target.value);
              }}
              placeholder={pastePlaceholder}
              className="w-full rounded-xl border border-border bg-surface px-3.5 py-3 text-base leading-relaxed text-ink placeholder:text-ink-muted/60 transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-canvas sm:text-sm dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-emerald-400"
            />
            <p className="mt-1.5 text-xs text-ink-muted">
              Works cleanly with copied PDF/Word text, LinkedIn exports, or rough
              bullet notes — AI will not invent missing metrics or dates.
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="file-panel"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={EDITORIAL_TRANSITION}
            className="space-y-2.5"
          >
            <motion.label
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              animate={
                dragging
                  ? {
                      scale: 1.01,
                      boxShadow: "0 0 0 4px rgba(52, 211, 153, 0.16)",
                    }
                  : { scale: 1, boxShadow: "0 0 0 0 rgba(52, 211, 153, 0)" }
              }
              transition={SNAPPY_SPRING}
              className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
                dragging
                  ? "border-accent bg-accent-soft/45 dark:border-emerald-400 dark:bg-emerald-500/15"
                  : "border-border bg-canvas/60 hover:border-accent/55 hover:bg-accent-soft/20 dark:border-white/15 dark:bg-[#0B0B0F]/65 dark:hover:border-emerald-400/50 dark:hover:bg-emerald-500/10"
              } ${disabled ? "pointer-events-none opacity-60" : ""}`}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300">
                <FileUp className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-ink">
                  Drag &amp; drop a PDF or Word (.docx) resume, or click to browse
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Text-selectable PDF or Word DOCX (max 4 MiB, no images or scanned PDFs)
                </p>
              </div>
              <input
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                disabled={disabled}
                onChange={handleInputChange}
                className="sr-only"
              />
            </motion.label>

            <AnimatePresence>
              {selectedFile ? (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={SNAPPY_SPRING}
                  className="flex items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent-soft/40 px-3.5 py-2.5 dark:border-emerald-400/30 dark:bg-emerald-500/15"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileCheck2 className="h-4 w-4 shrink-0 text-accent dark:text-emerald-300" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] tabular-nums text-ink-muted">
                        {Math.max(1, Math.round(selectedFile.size / 1024))} KB •{" "}
                        {selectedFile.name.toLowerCase().endsWith(".docx")
                          ? "Word (.docx)"
                          : "PDF (.pdf)"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onFileSelect(null)}
                    aria-label="Remove selected file"
                    className="rounded-lg p-1 text-ink-muted transition hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

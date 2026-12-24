"use client";

import {
  AlertTriangle,
  ArrowRight,
  ClipboardPaste,
  FileCheck2,
  FileUp,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { useId, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { EXTRACTION_STAGES } from "@/components/onboarding/onboarding-types";
import {
  countNonWhitespaceChars,
  MAX_CLIENT_FILE_BYTES,
  MIN_PASTE_NON_WS_CHARS,
  validateClientResumeFile,
} from "@/components/resume/ResumeSourceInput";
import type { CreationMethod } from "@/features/onboarding/schemas/onboardingSchema";

interface MethodSelectionProps {
  hasUsableProfile: boolean;
  existingProfileCount: number;
  selectedMethod: CreationMethod;
  onChooseManual: () => void;
  onChooseUpload: () => void;
  onChoosePaste: () => void;
  onUseCareerProfile: () => void;
  loadingProfile: boolean;
  rawResumeText: string;
  onRawResumeTextChange: (text: string) => void;
  selectedFile: File | null;
  onSelectFile: (file: File | null) => void;
  extracting: boolean;
  extractStage: number;
  error422: string | null;
  onClearError422: () => void;
}

function formatBytesLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function MethodSelection({
  hasUsableProfile,
  existingProfileCount,
  selectedMethod,
  onChooseManual,
  onChooseUpload,
  onChoosePaste,
  onUseCareerProfile,
  loadingProfile,
  rawResumeText,
  onRawResumeTextChange,
  selectedFile,
  onSelectFile,
  extracting,
  extractStage,
  error422,
  onClearError422,
}: MethodSelectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textAreaId = useId();
  const [dragging, setDragging] = useState(false);
  const [localFileError, setLocalFileError] = useState<string | null>(null);

  const activeError = error422 || localFileError;
  const nonWsCount = countNonWhitespaceChars(rawResumeText);

  const handleCandidateFile = (file: File | undefined) => {
    if (!file) return;
    setLocalFileError(null);
    onClearError422();

    const validationError = validateClientResumeFile(file);
    if (validationError) {
      setLocalFileError(validationError);
      onSelectFile(null);
      return;
    }

    onSelectFile(file);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    handleCandidateFile(file);
  };

  const handleDragOver = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    if (!extracting) setDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    if (extracting) return;
    handleCandidateFile(e.dataTransfer.files?.[0]);
  };

  // UPLOAD WORKSPACE: Replaces method cards completely (single card, zero duplicated tabs/links)
  if (selectedMethod === "upload") {
    return (
      <section
        aria-labelledby="upload-screen-heading"
        className="mx-auto w-full max-w-[680px] py-2 sm:py-6"
      >
        <div className="space-y-5 rounded-[20px] border border-border bg-surface p-5 shadow-xs sm:p-7 dark:border-white/[0.1] dark:bg-elevated">
          <div className="space-y-1.5">
            <h1
              id="upload-screen-heading"
              className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[26px]"
            >
              Upload your resume
            </h1>
            <p className="text-sm text-ink-muted">
              We&apos;ll extract your details for you to review.
            </p>
          </div>

          <input
            ref={fileInputRef}
            id="onboarding-file-input"
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            disabled={extracting}
            onChange={handleInputChange}
            className="sr-only"
          />

          {selectedFile ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-accent/35 bg-accent-soft/35 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-400/30 dark:bg-emerald-500/12">
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300">
                  <FileCheck2 aria-hidden="true" className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {formatBytesLabel(selectedFile.size)} ·{" "}
                    {selectedFile.name.toLowerCase().endsWith(".docx")
                      ? "Word (.docx)"
                      : "PDF (.pdf)"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:border-accent/45 disabled:opacity-50 dark:border-white/10 dark:bg-[#0B0B0F]"
                >
                  <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Replace file</span>
                </button>
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => {
                    onSelectFile(null);
                    setLocalFileError(null);
                    onClearError422();
                  }}
                  aria-label="Remove file"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink-muted transition-colors hover:border-red-300 hover:text-red-700 disabled:opacity-50 dark:border-white/10 dark:bg-[#0B0B0F] dark:hover:text-red-300"
                >
                  <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Remove file</span>
                </button>
              </div>
            </div>
          ) : (
            <label
              htmlFor="onboarding-file-input"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`flex min-h-[156px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed px-5 py-6 text-center transition-colors sm:min-h-[184px] ${
                dragging
                  ? "border-accent bg-accent-soft/45 dark:border-emerald-400 dark:bg-emerald-500/15"
                  : "border-border bg-canvas/70 hover:border-accent/55 hover:bg-accent-soft/20 dark:border-white/15 dark:bg-[#0B0B0F]/70 dark:hover:border-emerald-400/50"
              } ${extracting ? "pointer-events-none opacity-60" : ""}`}
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300">
                <FileUp aria-hidden="true" className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink">
                  Drag and drop your resume here, or{" "}
                  <span className="text-accent underline underline-offset-2 dark:text-emerald-300">
                    Choose file
                  </span>
                </p>
                <p className="text-xs text-ink-muted">
                  PDF or DOCX · Maximum {Math.round(MAX_CLIENT_FILE_BYTES / (1024 * 1024))} MiB · Scanned PDFs aren&apos;t supported.
                </p>
              </div>
            </label>
          )}

          {extracting ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 rounded-xl border border-accent/25 bg-accent-soft/45 px-3.5 py-2.5 text-xs font-medium text-ink dark:border-emerald-400/25 dark:bg-emerald-500/12"
            >
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-accent dark:text-emerald-300" />
              <span>{EXTRACTION_STAGES[extractStage] ?? EXTRACTION_STAGES[0]}</span>
            </div>
          ) : null}

          {activeError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200"
            >
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex-1 space-y-2">
                <p className="font-medium leading-relaxed">{activeError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setLocalFileError(null);
                    onClearError422();
                    onChoosePaste();
                  }}
                  className="font-semibold text-accent underline underline-offset-2 dark:text-emerald-300"
                >
                  Paste resume text instead
                </button>
              </div>
              <button
                type="button"
                aria-label="Dismiss upload message"
                onClick={() => {
                  setLocalFileError(null);
                  onClearError422();
                }}
                className="rounded-lg p-1 text-amber-900/70 hover:text-amber-950 dark:text-amber-200"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  // PASTE TEXT WORKSPACE: Replaces method cards completely (single textarea, zero PDF panel)
  if (selectedMethod === "paste") {
    return (
      <section
        aria-labelledby="paste-screen-heading"
        className="mx-auto w-full max-w-[680px] py-2 sm:py-6"
      >
        <div className="space-y-4 rounded-[20px] border border-border bg-surface p-5 shadow-xs sm:p-7 dark:border-white/[0.1] dark:bg-elevated">
          <div className="space-y-1.5">
            <h1
              id="paste-screen-heading"
              className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[26px]"
            >
              Paste your resume text
            </h1>
            <p className="text-sm text-ink-muted">
              Paste your resume, LinkedIn details or existing notes.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={textAreaId} className="text-xs font-semibold text-ink">
                Resume text
              </label>
              <div className="flex items-center gap-3">
                <span
                  className={`text-xs tabular-nums ${
                    nonWsCount >= MIN_PASTE_NON_WS_CHARS
                      ? "font-semibold text-emerald-700 dark:text-emerald-300"
                      : "text-ink-muted"
                  }`}
                >
                  {nonWsCount} / {MIN_PASTE_NON_WS_CHARS} min chars
                </span>
                {rawResumeText.length > 0 ? (
                  <button
                    type="button"
                    disabled={extracting}
                    onClick={() => {
                      onClearError422();
                      onRawResumeTextChange("");
                    }}
                    className="text-xs font-semibold text-ink-muted hover:text-ink disabled:opacity-50"
                  >
                    Clear text
                  </button>
                ) : null}
              </div>
            </div>

            <textarea
              id={textAreaId}
              maxLength={40_000}
              disabled={extracting}
              value={rawResumeText}
              onChange={(e) => {
                onClearError422();
                onRawResumeTextChange(e.target.value);
              }}
              placeholder="Paste your entire resume here (contact details, summary, experience, projects, education, technical skills, certifications)..."
              className="min-h-[220px] w-full rounded-xl border border-border bg-canvas px-4 py-3 text-base leading-relaxed text-ink placeholder:text-ink-muted/60 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 sm:min-h-[256px] sm:text-[15px] dark:border-white/[0.12] dark:bg-[#0B0B0F]"
            />
          </div>

          {extracting ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 rounded-xl border border-accent/25 bg-accent-soft/45 px-3.5 py-2.5 text-xs font-medium text-ink dark:border-emerald-400/25 dark:bg-emerald-500/12"
            >
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-accent dark:text-emerald-300" />
              <span>{EXTRACTION_STAGES[extractStage] ?? EXTRACTION_STAGES[0]}</span>
            </div>
          ) : null}

          {activeError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200"
            >
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="font-medium leading-relaxed">{activeError}</p>
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  // METHOD SELECTION PICKER: Compact options only (no inline upload or paste form rendered yet)
  return (
    <section
      aria-labelledby="method-selection-heading"
      className="mx-auto w-full max-w-4xl space-y-6 py-2 sm:py-8"
    >
      <div className="space-y-1.5 text-center">
        <h1
          id="method-selection-heading"
          className="font-display text-[28px] font-bold tracking-tight text-ink sm:text-[32px]"
        >
          How would you like to start?
        </h1>
        <p className="text-[15px] text-ink-muted">
          Choose how you want to create your resume.
        </p>
      </div>

      <div
        className={`grid gap-3.5 ${
          hasUsableProfile ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"
        }`}
      >
        <button
          type="button"
          onClick={onChooseManual}
          className="group flex min-h-[112px] sm:min-h-[126px] flex-col justify-between rounded-[20px] border border-border bg-surface p-4.5 text-left transition-[border-color,background-color,transform] duration-150 hover:border-accent/55 hover:bg-canvas/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.99] dark:border-white/[0.1] dark:bg-elevated dark:hover:border-emerald-400/50"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300">
              <Sparkles aria-hidden="true" className="h-4.5 w-4.5" />
            </span>
            <ArrowRight
              aria-hidden="true"
              className="h-4 w-4 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent dark:group-hover:text-emerald-300"
            />
          </div>
          <div className="mt-3 space-y-0.5">
            <p className="font-display text-sm font-bold text-ink">Build from scratch</p>
            <p className="text-xs text-ink-muted">Answer a few guided questions.</p>
          </div>
        </button>

        <button
          type="button"
          onClick={onChooseUpload}
          className="group flex min-h-[112px] sm:min-h-[126px] flex-col justify-between rounded-[20px] border border-border bg-surface p-4.5 text-left transition-[border-color,background-color,transform] duration-150 hover:border-accent/55 hover:bg-canvas/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.99] dark:border-white/[0.1] dark:bg-elevated dark:hover:border-emerald-400/50"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300">
              <FileUp aria-hidden="true" className="h-4.5 w-4.5" />
            </span>
            <ArrowRight
              aria-hidden="true"
              className="h-4 w-4 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent dark:group-hover:text-emerald-300"
            />
          </div>
          <div className="mt-3 space-y-0.5">
            <p className="font-display text-sm font-bold text-ink">Upload a resume</p>
            <p className="text-xs text-ink-muted">Import a PDF or DOCX.</p>
          </div>
        </button>

        <button
          type="button"
          onClick={onChoosePaste}
          className="group flex min-h-[112px] sm:min-h-[126px] flex-col justify-between rounded-[20px] border border-border bg-surface p-4.5 text-left transition-[border-color,background-color,transform] duration-150 hover:border-accent/55 hover:bg-canvas/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.99] dark:border-white/[0.1] dark:bg-elevated dark:hover:border-emerald-400/50"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300">
              <ClipboardPaste aria-hidden="true" className="h-4.5 w-4.5" />
            </span>
            <ArrowRight
              aria-hidden="true"
              className="h-4 w-4 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent dark:group-hover:text-emerald-300"
            />
          </div>
          <div className="mt-3 space-y-0.5">
            <p className="font-display text-sm font-bold text-ink">Paste text</p>
            <p className="text-xs text-ink-muted">Use existing resume or LinkedIn content.</p>
          </div>
        </button>

        {hasUsableProfile ? (
          <button
            type="button"
            disabled={loadingProfile}
            onClick={onUseCareerProfile}
            className="group flex min-h-[112px] sm:min-h-[126px] flex-col justify-between rounded-[20px] border border-border bg-surface p-4.5 text-left transition-[border-color,background-color,transform] duration-150 hover:border-accent/55 hover:bg-canvas/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.99] disabled:opacity-60 dark:border-white/[0.1] dark:bg-elevated dark:hover:border-emerald-400/50"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                {loadingProfile ? (
                  <Loader2 aria-hidden="true" className="h-4.5 w-4.5 animate-spin" />
                ) : (
                  <UserCheck aria-hidden="true" className="h-4.5 w-4.5" />
                )}
              </span>
              <ArrowRight
                aria-hidden="true"
                className="h-4 w-4 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent dark:group-hover:text-emerald-300"
              />
            </div>
            <div className="mt-3 space-y-0.5">
              <p className="font-display text-sm font-bold text-ink">Use Career Profile</p>
              <p className="text-xs text-ink-muted">
                Start with your saved details ({existingProfileCount}{" "}
                {existingProfileCount === 1 ? "item" : "items"}).
              </p>
            </div>
          </button>
        ) : null}
      </div>
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Sparkles, X } from "lucide-react";
import {
  countNonWhitespaceChars,
  MIN_PASTE_NON_WS_CHARS,
  ResumeSourceInput,
  type ResumeInputTab,
} from "@/components/resume/ResumeSourceInput";
import { useToast } from "@/components/ui/ToastProvider";
import { ApiClientError, ingestResume } from "@/lib/api/client";
import { dispatchMasterBankUpdated } from "@/lib/master-bank/events";
import type { MasterBankItem, Profile } from "@/types/resume";

const ONBOARDING_STEPS = [
  "Extracting profile details, headline, and contact links...",
  "Organizing work experience, projects, and education entries...",
  "Categorizing technical skills & saving to your permanent Master Bank...",
] as const;

interface AiOnboardingModalProps {
  open: boolean;
  onClose: () => void;
  onSkipped?: () => void;
  onSuccess?: (profile: Profile, items: MasterBankItem[]) => void;
}

export function AiOnboardingModal({
  open,
  onClose,
  onSkipped,
  onSuccess,
}: AiOnboardingModalProps) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<ResumeInputTab>("paste");
  const [rawText, setRawText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [error422, setError422] = useState<string | null>(null);

  useEffect(() => {
    if (!submitting) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) =>
        prev < ONBOARDING_STEPS.length - 1 ? prev + 1 : prev
      );
    }, 1500);
    return () => window.clearInterval(timer);
  }, [submitting]);

  if (!open) return null;

  const isReady =
    mode === "paste"
      ? countNonWhitespaceChars(rawText) >= MIN_PASTE_NON_WS_CHARS
      : selectedFile !== null;

  const handleClose = () => {
    if (submitting) return;
    setError422(null);
    onClose();
  };

  const handleSkip = () => {
    if (submitting) return;
    onSkipped?.();
    onClose();
  };

  const handleBuildMasterBank = async () => {
    setError422(null);

    if (mode === "paste" && countNonWhitespaceChars(rawText) < MIN_PASTE_NON_WS_CHARS) {
      showToast({
        type: "error",
        message: `Paste at least ${MIN_PASTE_NON_WS_CHARS} characters of resume or career details.`,
      });
      return;
    }

    if (mode === "file" && !selectedFile) {
      showToast({
        type: "error",
        message: "Choose a .pdf or .docx resume file first.",
      });
      return;
    }

    setStepIndex(0);
    setSubmitting(true);
    try {
      const res = await ingestResume(
        mode === "file" && selectedFile
          ? { file: selectedFile, autoSave: true }
          : { rawText, autoSave: true }
      );

      const savedItems = res.saved_items ?? [];
      if (res.profile) {
        dispatchMasterBankUpdated({ profile: res.profile, items: savedItems });
        onSuccess?.(res.profile, savedItems);
      }

      showToast({
        type: savedItems.length > 0 ? "success" : "info",
        message:
          savedItems.length > 0
            ? `AI built your Master Bank with ${savedItems.length} item(s) via ${res.provider_used}.`
            : "Profile saved, but no individual career entries were detected — you can add or re-import anytime.",
      });

      setRawText("");
      setSelectedFile(null);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 422) {
        setError422(err.message);
      } else {
        showToast({
          type: "error",
          message:
            err instanceof Error
              ? err.message
              : "Could not build Master Bank from this resume.",
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border bg-canvas/50 px-6 py-5">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-accent">
              <Sparkles className="h-3 w-3" />
              1-Step AI Onboarding
            </span>
            <h2
              id="ai-onboarding-title"
              className="font-display text-xl font-bold tracking-tight text-ink"
            >
              Let AI Build Your Master Bank
            </h2>
            <p className="text-xs leading-relaxed text-ink-muted">
              Paste your existing resume or upload a PDF / Word file once. No
              manual form-filling required — you can fine-tune everything later.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={handleClose}
            aria-label="Close onboarding modal"
            className="rounded-lg p-1.5 text-ink-muted transition hover:bg-canvas hover:text-ink disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <ResumeSourceInput
            mode={mode}
            onModeChange={setMode}
            rawText={rawText}
            onRawTextChange={setRawText}
            selectedFile={selectedFile}
            onFileSelect={setSelectedFile}
            disabled={submitting}
            error422={error422}
            onClearError422={() => setError422(null)}
            rows={9}
          />

          {submitting ? (
            <div className="space-y-2.5 rounded-xl border border-accent/30 bg-accent-soft/40 p-4">
              {ONBOARDING_STEPS.map((label, idx) => {
                const done = idx < stepIndex;
                const active = idx === stepIndex;
                return (
                  <div
                    key={label}
                    className="flex items-center gap-2.5 text-xs font-medium"
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : active ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-stone-300" />
                    )}
                    <span
                      className={active ? "font-semibold text-ink" : "text-ink-muted"}
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-border bg-canvas/40 px-6 py-4 sm:flex-row">
          <button
            type="button"
            disabled={submitting}
            onClick={handleSkip}
            className="text-xs font-medium text-ink-muted underline-offset-4 transition hover:text-ink hover:underline disabled:opacity-40"
          >
            Skip for now / Enter manually
          </button>

          <button
            type="button"
            disabled={submitting || !isReady}
            onClick={handleBuildMasterBank}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {submitting ? "Building Master Bank..." : "Let AI Build My Master Bank"}
          </button>
        </div>
      </div>
    </div>
  );
}

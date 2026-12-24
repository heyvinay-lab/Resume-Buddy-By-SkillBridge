"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Globe, Lock, X } from "lucide-react";
import { useRef } from "react";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { EDITORIAL_EASE } from "@/lib/motion";
import type { PublicationSummary } from "@/lib/resume/publication";
import type { ResumeListItem, TailoredResume } from "@/types/resume";
import { PublicationPanel } from "./PublicationPanel";

interface ManageSharingDialogProps {
  resume: TailoredResume | ResumeListItem | null;
  onClose: () => void;
  onPublicationChange: (resumeId: string, next: PublicationSummary | null) => void;
}

export function ManageSharingDialog({
  resume,
  onClose,
  onPublicationChange,
}: ManageSharingDialogProps) {
  const prefersReducedMotion = useReducedMotion();
  const dialogContainerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useDialogA11y({
    open: Boolean(resume),
    onClose,
    containerRef: dialogContainerRef,
    initialFocusRef: closeButtonRef,
  });

  const versionLabel =
    resume?.publication_mode === "live"
      ? "Live version"
      : resume?.publication_mode === "fixed"
        ? "Fixed version"
        : null;

  return (
    <AnimatePresence>
      {resume ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-sharing-title"
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          <motion.div
            ref={dialogContainerRef}
            tabIndex={-1}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.99 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.2,
              ease: EDITORIAL_EASE,
            }}
            className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-border bg-elevated shadow-2xl sm:rounded-3xl dark:border-white/[0.12] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border/80 px-5 py-4 sm:px-6 dark:border-white/[0.08]">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      resume.published
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-200"
                        : "border-border bg-canvas text-ink-muted dark:border-white/10"
                    }`}
                  >
                    {resume.published ? (
                      <Globe aria-hidden="true" className="size-3" />
                    ) : (
                      <Lock aria-hidden="true" className="size-3" />
                    )}
                    <span>
                      {resume.published
                        ? versionLabel
                          ? `Published · ${versionLabel}`
                          : "Published"
                        : "Private"}
                    </span>
                  </span>
                  {resume.published_updated_at ? (
                    <span className="text-[11px] text-ink-muted">
                      Updated {new Date(resume.published_updated_at).toLocaleDateString()}
                    </span>
                  ) : null}
                </div>

                <h2
                  id="manage-sharing-title"
                  className="truncate font-display text-lg font-semibold text-ink"
                >
                  Manage sharing — {resume.title}
                </h2>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close sharing dialog"
                onClick={onClose}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-ink-muted transition hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>

            <div className="rb-thin-scroll flex-1 overflow-y-auto p-5 sm:p-6">
              <PublicationPanel
                key={resume.id}
                resume={resume}
                saved
                onPublicationChange={(next) => onPublicationChange(resume.id, next)}
              />
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ExternalLink,
  FileText,
  Loader2,
  Printer,
  Save,
  X,
} from "lucide-react";
import { ResumeRenderer } from "@/components/templates/ResumeRenderer";
import { useToast } from "@/components/ui/ToastProvider";
import { patchApplicationById } from "@/lib/api/client";
import type { ApplicationStatus, ApplicationWithResume } from "@/types/resume";

interface InterviewVaultModalProps {
  application: ApplicationWithResume | null;
  onClose: () => void;
  onUpdated: (updated: ApplicationWithResume) => void;
}

export function InterviewVaultModal({
  application,
  onClose,
  onUpdated,
}: InterviewVaultModalProps) {
  const { showToast } = useToast();
  const [notes, setNotes] = useState(application?.notes ?? "");
  const [status, setStatus] = useState<ApplicationStatus>(
    application?.status ?? "Saved"
  );
  const [saving, setSaving] = useState(false);

  if (!application) return null;

  const handleSaveVault = async () => {
    setSaving(true);
    try {
      const res = await patchApplicationById(
        application.id,
        {
          notes: notes.trim() || null,
          status,
        },
        (msg) => showToast({ type: "error", message: msg })
      );
      onUpdated(res.application);
      showToast({ type: "success", message: "Interview Vault notes saved." });
    } catch {
      // Handled via toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs sm:p-6 print:static print:block print:bg-white print:p-0">
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl print:max-h-none print:rounded-none print:border-none print:shadow-none">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 print:hidden">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
              Interview Vault
            </p>
            <h2 className="truncate font-display text-lg font-bold text-ink">
              {application.role_title} — {application.company_name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {application.job_url ? (
              <a
                href={application.job_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-ink hover:border-accent"
              >
                Job Link
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}

            {application.tailored_resume ? (
              <>
                <Link
                  href={`/resumes/${application.tailored_resume.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-accent/40 bg-accent-soft/60 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent-soft"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Open in Studio
                </Link>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Export PDF
                </button>
              </>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close vault"
              className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto bg-canvas p-5 lg:grid-cols-12 print:block print:overflow-visible print:bg-white print:p-0">
          {/* Left: JD + Notes */}
          <div className="space-y-4 lg:col-span-5 print:hidden">
            <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <label className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  Pipeline Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
                  className="rounded-lg border border-border bg-canvas px-2.5 py-1 text-xs font-semibold text-ink"
                >
                  <option value="Saved">Saved</option>
                  <option value="Applied">Applied</option>
                  <option value="Interviewing">Interviewing</option>
                  <option value="Offer">Offer</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  Interview Prep & Notes
                </label>
                <textarea
                  rows={5}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Round details, interviewer names, system design topics, questions to ask..."
                  className="w-full rounded-xl border border-border px-3 py-2 text-xs leading-relaxed text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveVault}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Vault Updates
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-4">
              <h3 className="mb-2 font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Original Job Description
              </h3>
              {application.job_description ? (
                <div className="max-h-80 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-ink-muted">
                  {application.job_description}
                </div>
              ) : (
                <p className="text-xs text-ink-muted">
                  No job description text saved with this application.
                </p>
              )}
            </div>
          </div>

          {/* Right: Linked Tailored Resume */}
          <div className="lg:col-span-7 print:w-full">
            {application.tailored_resume ? (
              <ResumeRenderer
                templateId={application.tailored_resume.template_id}
                spacingMode={application.tailored_resume.spacing_mode}
                content={application.tailored_resume.tailored_content}
              />
            ) : (
              <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface p-6 text-center print:hidden">
                <p className="text-sm font-semibold text-ink">
                  No tailored resume linked yet.
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Link a tailored resume from the Tailor Studio to preview and
                  re-export it here before interviews.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { Briefcase, Loader2, X } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { createApplication } from "@/lib/api/client";
import type { ApplicationStatus, TailoredResume } from "@/types/resume";

interface SaveToTrackerModalProps {
  open: boolean;
  resume: TailoredResume;
  onClose: () => void;
  onSaved: () => void;
}

function splitResumeTitle(title: string): { role: string; company: string } {
  const parts = title.split(/\s+—\s+|\s+-\s+/);
  if (parts.length >= 2) {
    return {
      role: parts[0].trim(),
      company: parts.slice(1).join(" — ").trim(),
    };
  }
  return { role: title.trim(), company: "" };
}

export function SaveToTrackerModal({
  open,
  resume,
  onClose,
  onSaved,
}: SaveToTrackerModalProps) {
  const { showToast } = useToast();
  const initial = splitResumeTitle(resume.title);

  const [companyName, setCompanyName] = useState(initial.company);
  const [roleTitle, setRoleTitle] = useState(initial.role);
  const [status, setStatus] = useState<ApplicationStatus>("Saved");
  const [jobUrl, setJobUrl] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !roleTitle.trim()) return;

    setSaving(true);
    try {
      await createApplication(
        {
          company_name: companyName.trim(),
          role_title: roleTitle.trim(),
          status,
          job_url: jobUrl.trim() || null,
          job_description: jobDescription.trim(),
          notes: notes.trim() || null,
          tailored_resume_id: resume.id,
        },
        (msg) => showToast({ type: "error", message: msg })
      );

      showToast({
        type: "success",
        message: "Saved resume and job record to Application Tracker.",
      });
      onSaved();
      onClose();
    } catch {
      // Handled via toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs print:hidden">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-accent" />
            <h2 className="font-display text-lg font-bold text-ink">
              Save to Application Tracker
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-ink-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Company Name *
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-xl border border-border px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Role Title *
              </label>
              <input
                type="text"
                required
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                className="w-full rounded-xl border border-border px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="Saved">Saved</option>
                <option value="Applied">Applied</option>
                <option value="Interviewing">Interviewing</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Job URL (optional)
              </label>
              <input
                type="url"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-border px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              Job Description (for Interview Vault)
            </label>
            <textarea
              rows={3}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the JD here so you can review it alongside this resume before interviews."
              className="w-full rounded-xl border border-border px-3 py-2 text-xs leading-relaxed text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Referral contact, compensation target, or follow-up date"
              className="w-full rounded-xl border border-border px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-ink-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Save Application
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

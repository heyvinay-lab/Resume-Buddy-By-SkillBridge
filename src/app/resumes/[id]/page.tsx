"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Printer,
  Save,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { AtsScorePanel } from "@/components/resumes/AtsScorePanel";
import { DiffStudioPanel } from "@/components/resumes/DiffStudioPanel";
import { InlineContentEditor } from "@/components/resumes/InlineContentEditor";
import {
  ResumeRenderer,
  type OverflowReport,
} from "@/components/templates/ResumeRenderer";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { useToast } from "@/components/ui/ToastProvider";
import { applyDiffDecisionsToContent } from "@/lib/ai/verify-tailoring";
import { fetchResumeById, patchResumeById } from "@/lib/api/client";
import type {
  DiffItem,
  ResumeTemplateId,
  SpacingMode,
  TailoredResume,
  TailoredResumeContent,
} from "@/types/resume";

type StudioTab = "diffs" | "ats" | "edit";

export default function ResumeStudioPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resume, setResume] = useState<TailoredResume | null>(null);
  const [pendingManualContent, setPendingManualContent] =
    useState<TailoredResumeContent | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>("diffs");
  const [overflow, setOverflow] = useState<OverflowReport>({
    overflows: false,
    heightMm: 297,
    isA4Width: true,
  });

  const resumeId = params?.id;

  useEffect(() => {
    if (authLoading || !user || !resumeId) return;
    let active = true;

    async function loadResume() {
      try {
        const res = await fetchResumeById(resumeId, (msg) =>
          showToast({ type: "error", message: msg })
        );
        if (active) {
          setResume(res.resume);
          if (res.resume.diff_items.length === 0) {
            setActiveTab("edit");
          }
        }
      } catch {
        // Error toast already shown
      } finally {
        if (active) setLoading(false);
      }
    }

    loadResume();
    return () => {
      active = false;
    };
  }, [authLoading, user, resumeId, showToast]);

  const handleOverflowChange = useCallback((report: OverflowReport) => {
    setOverflow((prev) =>
      prev.overflows === report.overflows &&
      prev.heightMm === report.heightMm &&
      prev.isA4Width === report.isA4Width
        ? prev
        : report
    );
  }, []);

  const handleUpdateDiffs = async (nextDiffs: DiffItem[]) => {
    if (!resume) return;
    const prevResume = resume;
    const optimisticContent = applyDiffDecisionsToContent(
      resume.tailored_content,
      nextDiffs
    );
    setResume({
      ...resume,
      diff_items: nextDiffs,
      tailored_content: optimisticContent,
    });

    setSaving(true);
    try {
      const res = await patchResumeById(
        resume.id,
        { diff_items: nextDiffs },
        (msg) => showToast({ type: "error", message: msg })
      );
      setResume(res.resume);
    } catch {
      setResume(prevResume);
    } finally {
      setSaving(false);
    }
  };

  const handleSwitchTemplate = async (templateId: ResumeTemplateId) => {
    if (!resume || resume.template_id === templateId) return;
    const prev = resume;
    setResume({ ...resume, template_id: templateId });
    setSaving(true);
    try {
      const res = await patchResumeById(
        resume.id,
        { template_id: templateId },
        (msg) => showToast({ type: "error", message: msg })
      );
      setResume(res.resume);
    } catch {
      setResume(prev);
    } finally {
      setSaving(false);
    }
  };

  const handleSwitchSpacing = async (spacingMode: SpacingMode) => {
    if (!resume || resume.spacing_mode === spacingMode) return;
    const prev = resume;
    setResume({ ...resume, spacing_mode: spacingMode });
    setSaving(true);
    try {
      const res = await patchResumeById(
        resume.id,
        { spacing_mode: spacingMode },
        (msg) => showToast({ type: "error", message: msg })
      );
      setResume(res.resume);
    } catch {
      setResume(prev);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveManualContent = async (nextContent: TailoredResumeContent) => {
    if (!resume) return;
    setSaving(true);
    try {
      const res = await patchResumeById(
        resume.id,
        { tailored_content: nextContent },
        (msg) => showToast({ type: "error", message: msg })
      );
      setResume(res.resume);
      setPendingManualContent(null);
      showToast({
        type: "success",
        message: "Resume saved",
        actionLabel: "Return to Resumes →",
        onAction: () => router.push("/dashboard"),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveResume = async () => {
    if (!resume) return;
    setSaving(true);
    try {
      const res = await patchResumeById(
        resume.id,
        {
          template_id: resume.template_id,
          spacing_mode: resume.spacing_mode,
          diff_items: resume.diff_items,
          ...(pendingManualContent
            ? { tailored_content: pendingManualContent }
            : {}),
        },
        (msg) => showToast({ type: "error", message: msg })
      );
      setResume(res.resume);
      setPendingManualContent(null);
      showToast({
        type: "success",
        message: "Resume saved",
        actionLabel: "Return to Resumes →",
        onAction: () => router.push("/dashboard"),
      });
    } catch {
      // Handled via toast
    } finally {
      setSaving(false);
    }
  };

  const handleAddSkillsToResume = async (skillsToAdd: string[]) => {
    if (!resume) return;
    const nextContent = structuredClone(resume.tailored_content);

    if (nextContent.skills.length > 0) {
      nextContent.skills[0].tags = Array.from(
        new Set([...nextContent.skills[0].tags, ...skillsToAdd])
      );
    } else {
      nextContent.skills.push({
        id: "verified-skills-temp",
        user_id: resume.user_id,
        item_type: "skill",
        title: "Verified Skills",
        subtitle: null,
        location: null,
        start_date: null,
        end_date: null,
        is_current: false,
        bullets: [],
        tags: skillsToAdd,
        metadata: {},
        sort_order: 0,
        created_at: resume.created_at,
        updated_at: resume.updated_at,
      });
    }

    await handleSaveManualContent(nextContent);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <AppShell
      title={resume?.title ?? "Resume Editor"}
      subtitle="Edit sections directly, review AI rewrites, tune 1-page A4 spacing, and download a selectable PDF."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Resumes
          </Link>
          {resume ? (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveResume}
                className="inline-flex items-center gap-1.5 rounded-xl border border-accent/40 bg-accent-soft/70 px-4 py-2 text-xs font-semibold text-accent transition hover:bg-accent-soft disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {saving ? "Saving..." : "Save Resume"}
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
              >
                <Printer className="h-3.5 w-3.5" />
                Download PDF
              </button>
            </>
          ) : null}
        </div>
      }
    >
      {loading ? (
        <div className="flex h-72 items-center justify-center rounded-2xl border border-border bg-surface">
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
        </div>
      ) : !resume ? (
        <div className="rounded-2xl border border-border bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-ink">
            Tailored resume not found.
          </p>
          <Link
            href="/tailor"
            className="mt-3 inline-flex rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white"
          >
            Tailor a New Resume
          </Link>
        </div>
      ) : (
        <div className="space-y-4 print:space-y-0">
          {/* Sticky Studio Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3.5 shadow-2xs print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              {/* Template Switcher */}
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  Template
                </span>
                <select
                  value={resume.template_id}
                  disabled={saving}
                  onChange={(e) =>
                    handleSwitchTemplate(e.target.value as ResumeTemplateId)
                  }
                  className="rounded-lg border border-border bg-canvas px-2.5 py-1 text-xs font-semibold text-ink focus:border-accent focus:outline-none"
                >
                  {TEMPLATE_REGISTRY.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Spacing Scale Toggle */}
              <div className="flex items-center gap-1 rounded-lg border border-border bg-canvas p-0.5">
                {(["compact", "standard", "relaxed"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={saving}
                    onClick={() => handleSwitchSpacing(mode)}
                    className={
                      resume.spacing_mode === mode
                        ? "rounded-md bg-surface px-2.5 py-1 font-mono text-[11px] font-semibold capitalize text-accent shadow-2xs"
                        : "px-2.5 py-1 font-mono text-[11px] capitalize text-ink-muted hover:text-ink"
                    }
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Save Status & A4 Overflow Indicators */}
            <div className="flex flex-wrap items-center gap-2">
              {saving ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft/60 px-3 py-1 font-mono text-[11px] font-semibold text-accent">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving...
                </span>
              ) : pendingManualContent !== null ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 font-mono text-[11px] font-semibold text-amber-900">
                  Unsaved edits
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-800">
                  All changes saved ✓
                </span>
              )}

              {!overflow.isA4Width ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas px-3 py-1 font-mono text-[11px] font-medium text-ink-muted">
                  Mobile View (A4 checked at &ge;768px)
                </span>
              ) : overflow.overflows ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 font-mono text-[11px] font-semibold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                  Overflows A4 ({overflow.heightMm}mm) — switch to Compact or
                  trim a bullet
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Fits 1 A4 Page ({overflow.heightMm}mm / 297mm)
                </span>
              )}
            </div>
          </div>

          {/* Main 2-Pane Workbench */}
          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12 print:block">
            {/* Left Studio Panel */}
            <section className="rounded-2xl border border-border bg-surface p-4 shadow-2xs xl:col-span-5 print:hidden">
              <div className="mb-4 flex rounded-xl border border-border bg-canvas p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveTab("diffs")}
                  className={
                    activeTab === "diffs"
                      ? "flex-1 rounded-lg bg-surface py-2 text-ink shadow-2xs"
                      : "flex-1 py-2 text-ink-muted hover:text-ink"
                  }
                >
                  AI Edits ({resume.diff_items.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("edit")}
                  className={
                    activeTab === "edit"
                      ? "flex-1 rounded-lg bg-surface py-2 text-ink shadow-2xs"
                      : "flex-1 py-2 text-ink-muted hover:text-ink"
                  }
                >
                  Manual Edit
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("ats")}
                  className={
                    activeTab === "ats"
                      ? "flex-1 rounded-lg bg-surface py-2 text-ink shadow-2xs"
                      : "flex-1 py-2 text-ink-muted hover:text-ink"
                  }
                >
                  ATS &amp; Gaps
                </button>
              </div>

              {activeTab === "diffs" ? (
                <DiffStudioPanel
                  diffItems={resume.diff_items}
                  saving={saving}
                  onUpdateDiffs={handleUpdateDiffs}
                />
              ) : activeTab === "ats" ? (
                <AtsScorePanel
                  resume={resume}
                  onAddSkillsToResume={handleAddSkillsToResume}
                />
              ) : (
                <InlineContentEditor
                  key={resume.updated_at}
                  content={pendingManualContent ?? resume.tailored_content}
                  saving={saving}
                  onSaveContent={handleSaveManualContent}
                  onPendingDraftChange={setPendingManualContent}
                />
              )}
            </section>

            {/* Right Live A4 Preview */}
            <section className="xl:col-span-7 print:w-full">
              <ResumeRenderer
                templateId={resume.template_id}
                spacingMode={resume.spacing_mode}
                content={pendingManualContent ?? resume.tailored_content}
                onOverflowChange={handleOverflowChange}
              />
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}

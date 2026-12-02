"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Edit2,
  Loader2,
  Printer,
  Save,
  Sparkles,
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
import { AnimatedCheckIcon } from "@/components/ui/MotionPrimitives";
import { useToast } from "@/components/ui/ToastProvider";
import { applyDiffDecisionsToContent } from "@/lib/ai/verify-tailoring";
import { fetchResumeById, patchResumeById } from "@/lib/api/client";
import { EDITORIAL_TRANSITION, SNAPPY_SPRING } from "@/lib/motion";
import type {
  DiffItem,
  ResumeTemplateId,
  SpacingMode,
  TailoredResume,
  TailoredResumeContent,
} from "@/types/resume";

type StudioTab = "diffs" | "ats" | "edit";
type MobileStudioTab = "preview" | StudioTab;

function preserveEffectiveSpacing(serverResume: TailoredResume): TailoredResume {
  const autoKey = `rb_auto_spacing_${serverResume.id}`;
  if (serverResume.spacing_mode === "auto") {
    try {
      window.localStorage.removeItem(autoKey);
    } catch {
      // Ignore storage failures
    }
    return serverResume;
  }
  try {
    if (window.localStorage.getItem(autoKey) === "1") {
      return { ...serverResume, spacing_mode: "auto" };
    }
  } catch {
    // Ignore storage failures
  }
  return serverResume;
}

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
  const [mobileTab, setMobileTab] = useState<MobileStudioTab>("preview");
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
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
          const loaded = preserveEffectiveSpacing(res.resume);
          setResume(loaded);
          if (loaded.diff_items.length === 0) {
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
      setResume(preserveEffectiveSpacing(res.resume));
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
      setResume(preserveEffectiveSpacing(res.resume));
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
    const autoKey = `rb_auto_spacing_${resume.id}`;
    try {
      const res = await patchResumeById(
        resume.id,
        { spacing_mode: spacingMode },
        (msg) => showToast({ type: "error", message: msg })
      );
      if (spacingMode === "auto" && res.spacing_fallback) {
        try {
          window.localStorage.setItem(autoKey, "1");
        } catch {
          // Ignore storage failures
        }
        setResume({ ...res.resume, spacing_mode: "auto" });
        showToast({
          type: "info",
          message:
            "Auto Fit active in Studio (run supabase/migrations/002_auto_spacing_mode.sql in Supabase SQL Editor to persist Auto mode).",
        });
      } else {
        try {
          window.localStorage.removeItem(autoKey);
        } catch {
          // Ignore storage failures
        }
        setResume(res.resume);
      }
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
      setResume(preserveEffectiveSpacing(res.resume));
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
      setResume(preserveEffectiveSpacing(res.resume));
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

  const startEditingTitle = () => {
    if (!resume) return;
    setTitleDraft(resume.title);
    setEditingTitle(true);
  };

  const commitTitleEdit = async () => {
    if (!resume) {
      setEditingTitle(false);
      return;
    }
    const trimmed = titleDraft.trim();
    setEditingTitle(false);
    if (!trimmed || trimmed === resume.title) return;

    const prev = resume;
    setResume({ ...resume, title: trimmed });
    setSaving(true);
    try {
      const res = await patchResumeById(
        resume.id,
        { title: trimmed },
        (msg) => showToast({ type: "error", message: msg })
      );
      setResume(preserveEffectiveSpacing(res.resume));
      showToast({ type: "success", message: "Resume title updated." });
    } catch {
      setResume(prev);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title={resume?.title ?? "Resume Studio"}
      subtitle="Edit sections directly, review AI suggestions, fine-tune 1-page A4 spacing, and export a selectable PDF."
      maxWidth="7xl"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink-muted transition hover:border-ink/30 hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Resumes
          </Link>
          {resume ? (
            <div className="hidden items-center gap-2 lg:flex">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveResume}
                className="inline-flex items-center gap-1.5 rounded-xl border border-accent/35 bg-accent-soft/75 px-4 py-2 text-xs font-semibold text-accent transition hover:bg-accent-soft disabled:opacity-50 dark:border-purple-400/35 dark:text-purple-300 dark:hover:bg-purple-500/25"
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-canvas transition hover:opacity-90"
              >
                <Printer className="h-3.5 w-3.5" />
                Download PDF
              </button>
            </div>
          ) : null}
        </div>
      }
    >
      {loading ? (
        <div className="flex h-72 items-center justify-center rounded-3xl border border-border bg-surface">
          <Loader2 className="h-5 w-5 animate-spin text-accent dark:text-purple-300" />
        </div>
      ) : !resume ? (
        <div className="rounded-3xl border border-border bg-surface p-8 text-center">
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
          {/* Mobile Metadata Row (Template + Status < 1024px) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface px-3.5 py-2.5 shadow-2xs lg:hidden print:hidden">
            <select
              aria-label="Template selector"
              value={resume.template_id}
              disabled={saving}
              onChange={(e) =>
                handleSwitchTemplate(e.target.value as ResumeTemplateId)
              }
              className="min-w-0 flex-1 rounded-xl border border-border bg-canvas px-2.5 py-1.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F] sm:max-w-[235px]"
            >
              {TEMPLATE_REGISTRY.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              {saving ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-soft/60 px-2.5 py-0.5 text-[11px] font-semibold text-accent dark:border-purple-400/25 dark:text-purple-300">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving...
                </span>
              ) : pendingManualContent !== null ? (
                <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300">
                  Unsaved
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Check className="h-3 w-3" />
                  Saved
                </span>
              )}

              {overflow.overflows ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300">
                  <AlertTriangle className="h-3 w-3" />
                  {overflow.heightMm}mm
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  {overflow.heightMm}mm
                </span>
              )}
            </div>
          </div>

          {/* Mobile Sticky Action Strip + 4-Tab Bar (< 1024px) */}
          <div className="sticky top-16 z-30 -mx-4 space-y-2 border-b border-border/80 bg-canvas/95 px-4 py-2.5 backdrop-blur-md dark:border-white/[0.08] sm:-mx-6 sm:px-6 lg:hidden print:hidden">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveResume}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-accent/35 bg-accent-soft/80 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent-soft disabled:opacity-50 dark:border-purple-400/35 dark:text-purple-300"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{saving ? "Saving" : "Save"}</span>
              </button>

              <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5">
                {resume.spacing_mode === "auto" ? (
                  <Sparkles className="hidden h-3.5 w-3.5 shrink-0 text-accent dark:text-purple-300 sm:inline" />
                ) : null}
                <select
                  aria-label="Spacing density mode (mobile)"
                  value={resume.spacing_mode}
                  disabled={saving}
                  onChange={(e) =>
                    handleSwitchSpacing(e.target.value as SpacingMode)
                  }
                  className="w-full max-w-[140px] rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#14141B]"
                >
                  <option value="auto">Auto Fit</option>
                  <option value="compact">Compact</option>
                  <option value="standard">Standard</option>
                  <option value="relaxed">Relaxed</option>
                </select>
              </div>

              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-ink px-3 py-1.5 text-xs font-semibold text-canvas transition hover:opacity-90"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>PDF</span>
              </button>
            </div>

            <div className="relative grid grid-cols-4 rounded-xl border border-border bg-surface p-1 text-[11px] font-semibold dark:border-white/[0.08] dark:bg-[#14141B]">
              {(
                [
                  { id: "preview", label: "Preview" },
                  { id: "diffs", label: `AI (${resume.diff_items.length})` },
                  { id: "edit", label: "Edit" },
                  { id: "ats", label: "ATS" },
                ] as const
              ).map((tab) => {
                const active = mobileTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setMobileTab(tab.id);
                      if (tab.id !== "preview") {
                        setActiveTab(tab.id);
                      }
                    }}
                    className={`relative z-10 rounded-lg py-1.5 text-center transition-colors ${
                      active ? "text-ink" : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="mobile-studio-tab"
                        transition={SNAPPY_SPRING}
                        className="absolute inset-0 -z-10 rounded-lg bg-accent-soft/80 shadow-2xs ring-1 ring-accent/25 dark:bg-purple-500/20 dark:ring-purple-400/30"
                      />
                    ) : null}
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desktop Studio Controls Bar (>= 1024px) */}
          <div className="hidden flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3.5 shadow-2xs lg:flex print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              {/* Inline Title Rename */}
              <div className="flex items-center gap-1.5 border-r border-border pr-3">
                {editingTitle ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      autoFocus
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      onBlur={commitTitleEdit}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void commitTitleEdit();
                        } else if (e.key === "Escape") {
                          setEditingTitle(false);
                        }
                      }}
                      className="w-52 rounded-lg border border-accent bg-surface px-2.5 py-1 text-xs font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 dark:border-purple-400 dark:bg-[#0B0B0F]"
                    />
                    <button
                      type="button"
                      onClick={() => void commitTitleEdit()}
                      aria-label="Save title"
                      className="rounded-lg bg-accent p-1 text-white"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={startEditingTitle}
                    className="inline-flex max-w-[200px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-ink transition hover:bg-canvas hover:text-accent dark:hover:text-purple-300"
                    title="Click to rename resume"
                  >
                    <span className="truncate">{resume.title}</span>
                    <Edit2 className="h-3 w-3 shrink-0 text-ink-muted" />
                  </button>
                )}
              </div>

              {/* Template Switcher */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-ink-muted">
                  Template
                </span>
                <select
                  value={resume.template_id}
                  disabled={saving}
                  onChange={(e) =>
                    handleSwitchTemplate(e.target.value as ResumeTemplateId)
                  }
                  className="rounded-xl border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                >
                  {TEMPLATE_REGISTRY.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Auto Fit Active Badge + Compact Override Menu */}
              <div className="flex items-center gap-2">
                {resume.spacing_mode === "auto" ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent dark:border-purple-400/25 dark:text-purple-300">
                    <Sparkles className="h-3 w-3" />
                    Auto Fit
                  </span>
                ) : null}
                <select
                  aria-label="Spacing density mode"
                  value={resume.spacing_mode}
                  disabled={saving}
                  onChange={(e) =>
                    handleSwitchSpacing(e.target.value as SpacingMode)
                  }
                  className="rounded-xl border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                >
                  <option value="auto">Auto (Recommended)</option>
                  <option value="compact">Compact</option>
                  <option value="standard">Standard</option>
                  <option value="relaxed">Relaxed</option>
                </select>
              </div>
            </div>

            {/* Live Save Status & A4 Overflow Indicators */}
            <div className="flex flex-wrap items-center gap-2">
              <AnimatePresence mode="wait" initial={false}>
                {saving ? (
                  <motion.span
                    key="saving"
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={EDITORIAL_TRANSITION}
                    className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft/60 px-3 py-1 text-xs font-semibold text-accent dark:border-purple-400/25 dark:text-purple-300"
                  >
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Saving...
                  </motion.span>
                ) : pendingManualContent !== null ? (
                  <motion.span
                    key="unsaved"
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={EDITORIAL_TRANSITION}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300"
                  >
                    Unsaved edits
                  </motion.span>
                ) : (
                  <motion.span
                    key="saved"
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={EDITORIAL_TRANSITION}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300"
                  >
                    <AnimatedCheckIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    All changes saved
                  </motion.span>
                )}
              </AnimatePresence>

              {overflow.overflows ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold tabular-nums text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                  Overflows A4 ({overflow.heightMm}mm) — switch to Compact or
                  trim a bullet
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold tabular-nums text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Fits 1 A4 Page ({overflow.heightMm}mm / 297mm)
                </span>
              )}
            </div>
          </div>

          {/* Main 2-Pane Workbench */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 print:block">
            {/* Left Studio Panel */}
            <section
              className={`${
                mobileTab === "preview" ? "hidden lg:block" : "block"
              } rounded-3xl border border-border bg-surface p-4 shadow-2xs lg:col-span-5 print:hidden`}
            >
              <div className="relative mb-4 hidden grid-cols-3 rounded-xl border border-border bg-canvas p-1 text-xs font-semibold dark:border-white/[0.08] dark:bg-[#0B0B0F] lg:grid">
                {(
                  [
                    { id: "diffs", label: `AI Edits (${resume.diff_items.length})` },
                    { id: "edit", label: "Manual Edit" },
                    { id: "ats", label: "ATS & Gaps" },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.id);
                        setMobileTab(tab.id);
                      }}
                      className={`relative z-10 rounded-lg py-2 transition-colors ${
                        active ? "text-ink" : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="studio-panel-tab"
                          transition={SNAPPY_SPRING}
                          className="absolute inset-0 -z-10 rounded-lg bg-surface shadow-xs ring-1 ring-border/70 dark:bg-elevated dark:ring-white/10"
                        />
                      ) : null}
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {activeTab === "diffs" ? (
                  <motion.div
                    key="tab-diffs"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={EDITORIAL_TRANSITION}
                  >
                    <DiffStudioPanel
                      diffItems={resume.diff_items}
                      saving={saving}
                      onUpdateDiffs={handleUpdateDiffs}
                    />
                  </motion.div>
                ) : activeTab === "ats" ? (
                  <motion.div
                    key="tab-ats"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={EDITORIAL_TRANSITION}
                  >
                    <AtsScorePanel
                      resume={resume}
                      onAddSkillsToResume={handleAddSkillsToResume}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="tab-edit"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={EDITORIAL_TRANSITION}
                  >
                    <InlineContentEditor
                      key={resume.updated_at}
                      content={pendingManualContent ?? resume.tailored_content}
                      saving={saving}
                      onSaveContent={handleSaveManualContent}
                      onPendingDraftChange={setPendingManualContent}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            {/* Right Live A4 Preview */}
            <section
              className={`${
                mobileTab === "preview" ? "block" : "hidden lg:block"
              } studio-desk-bg rounded-3xl border border-border p-3 shadow-sm sm:p-5 lg:col-span-7 print:!block print:rounded-none print:border-0 print:bg-white print:p-0 print:shadow-none`}
            >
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

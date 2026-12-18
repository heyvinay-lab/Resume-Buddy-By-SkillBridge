"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronDown, X } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import {
  EditorHeader,
  type EditorView,
} from "@/components/navigation/EditorHeader";
import { DiffStudioPanel } from "@/components/resumes/DiffStudioPanel";
import { LayoutControlsPanel } from "@/components/resumes/LayoutControlsPanel";
import { PublicationPanel } from "@/components/resumes/PublicationPanel";
import { ResumeFields, smallButton } from "@/components/resumes/ResumeFields";
import { useResumeDraft } from "@/components/resumes/useResumeDraft";
import { FitStatusBadge } from "@/components/templates/FitStatusBadge";
import { ResumeRenderer, type OverflowReport } from "@/components/templates/ResumeRenderer";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { useToast } from "@/components/ui/ToastProvider";
import { applyDiffDecisionsToContent } from "@/lib/ai/verify-tailoring";
import { apiFetch, createResume, fetchResumeById } from "@/lib/api/client";
import { SNAPPY_SPRING } from "@/lib/motion";
import { DEFAULT_RESUME_LAYOUT } from "@/lib/resume/document";
import {
  buildLayoutCustomizationPatch,
  buildResetFormattingPatch,
  buildSpacingModePatch,
  resolveEffectiveSpacing,
} from "@/lib/resume/spacing-preference";
import type { ResumeLayout, SpacingMode, TailoredResume } from "@/types/resume";
import { AtsScorePanel } from "./AtsScorePanel";

type StudioView = EditorView | "share";

export function ResumeStudio({ id, initialView }: { id: string; initialView: StudioView }) {
  const { user } = useAuth();
  const [resume, setResume] = useState<TailoredResume | null>(null);
  const [error, setError] = useState("");
  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
    let current = true;
    void fetchResumeById(id).then(({ resume: result }) => {
      if (current) setResume(resolveEffectiveSpacing(result));
    }).catch((err) => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [id, uid]);

  return (
    <AppShell title="Resume studio" maxWidth="7xl" hidePageHeader hideWorkspaceNav>
      {error ? (
        <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-border bg-surface p-6">
          <h1 className="font-display text-xl font-bold">Could not open this resume</h1>
          <p className="mt-2 text-sm text-ink-muted" role="alert">{error}</p>
          <Link href="/dashboard" className="mt-4 inline-flex min-h-10 items-center font-semibold text-accent hover:underline dark:text-emerald-300">
            Back to My Resumes
          </Link>
        </div>
      ) : resume && resume.id === id && resume.user_id === uid ? (
        <StudioEditor key={`${resume.id}:${resume.user_id}`} initial={resume} initialView={initialView} />
      ) : (
        <div className="print:hidden">
          <div className="px-3 pt-3 sm:px-6 sm:pt-4">
            <div className="mx-auto h-14 max-w-7xl animate-pulse rounded-full border border-border/90 bg-surface/90 shadow-[0_8px_28px_-12px_rgba(20,20,19,0.12)] sm:h-[60px] dark:border-white/[0.11] dark:bg-[#14141B]/90" />
          </div>
          <div className="mx-auto mt-6 grid max-w-7xl gap-4 px-3 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="flex h-96 items-center justify-center rounded-3xl border border-border/80 bg-surface lg:col-span-5">
              <BrandLoader variant="card" label="Opening your resume studio…" />
            </div>
            <div className="hidden h-96 animate-pulse rounded-3xl bg-surface lg:col-span-7 lg:block" />
          </div>
        </div>
      )}
    </AppShell>
  );
}

function StudioEditor({ initial, initialView }: { initial: TailoredResume; initialView: StudioView }) {
  const router = useRouter();
  const { showToast } = useToast();
  const editor = useResumeDraft(initial);
  const { draft, change, status, error, flush, undo, redo, canUndo, canRedo } = editor;
  const [view, setView] = useState<EditorView>(initialView === "share" ? "content" : initialView);
  const [sharing, setSharing] = useState(initialView === "share");
  const shareDialog = useRef<HTMLDialogElement>(null);
  const [overflowReport, setOverflowReport] = useState<OverflowReport | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [copying, setCopying] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const copyId = useRef<string | null>(null);
  const onOverflow = useCallback((report: OverflowReport) => setOverflowReport(report), []);
  const onOptimizing = useCallback((busy: boolean) => setOptimizing(busy), []);

  useEffect(() => {
    const handler = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, [flush]);

  useEffect(() => {
    if (sharing && !shareDialog.current?.open) shareDialog.current?.showModal();
  }, [sharing]);

  const layout = draft.tailored_content.layout ?? DEFAULT_RESUME_LAYOUT;
  const handleLayoutPatch = (
    patch: Partial<ResumeLayout>,
    promoteToManual = false
  ) => {
    change(buildLayoutCustomizationPatch(draft, patch, promoteToManual));
  };

  const handleSpacingModeChange = (mode: SpacingMode) => {
    change(buildSpacingModePatch(draft, mode));
  };

  const handleResetDefaults = () => {
    change(buildResetFormattingPatch(draft));
  };

  const saveCopy = async () => {
    if (copying) return;
    setCopying(true);
    copyId.current ??= crypto.randomUUID();
    try {
      const copy = await createResume({
        kind: "manual", request_id: copyId.current, title: `${(draft.title.trim() || "Untitled resume").slice(0, 193)} (copy)`,
        template_id: draft.template_id, document: draft.tailored_content,
      });
      router.push(`/resumes/${copy.resume.id}`);
    } catch (err) {
      showToast({ type: "error", message: err instanceof Error ? err.message : "Could not save a copy." });
    } finally {
      setCopying(false);
    }
  };

  const handleExportPdf = () => {
    setView("preview");
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.print()));
  };

  const handleExportDocx = async () => {
    try {
      const { downloadResumeDocx } = await import("@/lib/resume/export-docx");
      const filename = await downloadResumeDocx(
        draft.tailored_content,
        draft.template_id,
        draft.title || draft.tailored_content.contact.full_name || "resume"
      );
      showToast({ type: "success", message: `Saved ${filename}` });
    } catch (err) {
      showToast({
        type: "error",
        message: err instanceof Error ? err.message : "Could not generate .docx file.",
      });
    }
  };

  const views = [
    ["content", "Edit"], ["preview", "Preview"], ["suggestions", "AI Edits"], ["analysis", "ATS & Gaps"],
  ] as const;
  const templateName = TEMPLATE_REGISTRY.find(({ id }) => id === draft.template_id)?.name;

  return (
    <div className="workspace-enter">
      <h1 className="sr-only">Resume studio: {draft.title || "Untitled resume"}</h1>

      <EditorHeader
        draft={draft}
        status={status}
        error={error}
        view={view}
        canUndo={canUndo}
        canRedo={canRedo}
        copying={copying}
        fitMetrics={overflowReport?.metrics ?? null}
        onChange={change}
        onFlush={flush}
        onUndo={undo}
        onRedo={redo}
        onViewChange={setView}
        onOpenShare={() => setSharing(true)}
        onExportPdf={handleExportPdf}
        onExportDocx={handleExportDocx}
        onDuplicate={saveCopy}
      />

      <main
        id="editor-workspace"
        className="mx-auto w-full max-w-7xl px-3 pt-4 pb-16 sm:px-6 sm:pt-6 sm:pb-16 lg:px-8 print:max-w-none print:p-0"
      >
        <div className="grid items-start gap-4 lg:grid-cols-12 lg:gap-x-6 print:block">
          <div className={`min-w-0 space-y-3 print:hidden ${view === "preview" ? "lg:col-span-10 lg:col-start-2" : "lg:col-span-5 lg:rounded-3xl lg:border lg:border-border lg:bg-surface lg:p-4 lg:shadow-2xs"}`}>
            <div className={`flex w-fit max-w-full flex-wrap gap-0.5 rounded-2xl border border-border bg-surface p-1 shadow-2xs ${view !== "preview" ? "lg:grid lg:w-full lg:grid-cols-3 lg:bg-canvas" : ""}`} role="group" aria-label="Workspace view">
              {views.map(([key, label]) => {
                const active = view === key;
                return (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={active}
                    className={`relative isolate min-h-9 rounded-xl px-2.5 text-xs font-semibold sm:px-4 ${key === "preview" && view !== "preview" ? "lg:hidden" : ""} ${active ? "text-accent dark:text-emerald-300" : "text-ink-muted hover:text-ink"}`}
                    onClick={() => setView(key)}
                  >
                    {active && <motion.span layoutId="studio-view-pill" transition={SNAPPY_SPRING} className="absolute inset-0 -z-10 rounded-xl border border-accent/20 bg-accent-soft" />}
                    {label}
                  </button>
                );
              })}
            </div>

            {view !== "preview" && (
              <section className="min-w-0 rounded-3xl border border-border bg-surface p-3 shadow-2xs sm:p-4 lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none" aria-label="Editing controls">
                {view === "content" && (
                  <div className="space-y-3">
                    <details className="group rounded-2xl border border-border bg-canvas/45">
                      <summary className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl px-3.5 py-3 [&::-webkit-details-marker]:hidden">
                        <span className="min-w-0">
                          <span className="block font-display text-sm font-bold">Layout and typography</span>
                          <span className="mt-0.5 block text-xs text-ink-muted">{templateName}</span>
                        </span>
                        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-ink-muted transition group-open:rotate-180" />
                      </summary>
                      <div className="border-t border-border/80 p-3.5">
                        <LayoutControlsPanel
                          templateId={draft.template_id}
                          spacingMode={draft.spacing_mode}
                          layout={layout}
                          fitMetrics={overflowReport?.metrics ?? null}
                          onTemplateChange={(template_id) => change({ template_id })}
                          onSpacingModeChange={handleSpacingModeChange}
                          onLayoutPatch={handleLayoutPatch}
                          onResetDefaults={handleResetDefaults}
                        />
                      </div>
                    </details>
                    <ResumeFields content={draft.tailored_content} template={draft.template_id} userId={draft.user_id}
                      onChange={(tailored_content) => change({ tailored_content })} />
                  </div>
                )}
                {view === "analysis" && <AtsScorePanel resume={draft} />}
                {view === "suggestions" && (
                  <div className="space-y-4">
                    <p className="text-sm leading-6 text-ink-muted">Review wording suggestions against your original text. This sends the visible summary and a selection of bullets to our AI writing assistant.</p>
                    <button type="button" className={smallButton} disabled={status !== "saved" || reviewing} onClick={async () => {
                      setReviewing(true);
                      try {
                        const result = await apiFetch<{ count: number }>(`/api/resumes/${draft.id}/assist`, {
                          method: "POST", body: JSON.stringify({ revision: draft.revision ?? 0 }),
                        });
                        if (result.count) {
                          router.replace(`/resumes/${draft.id}?view=suggestions`);
                          editor.reload((await fetchResumeById(draft.id)).resume);
                          showToast({
                            type: "success",
                            message: `Added ${result.count} wording suggestion${result.count === 1 ? "" : "s"}.`,
                          });
                        } else showToast({ type: "info", message: "Your bullets already read crisply — no wording changes suggested." });
                      } catch (err) {
                        showToast({ type: "error", message: err instanceof Error ? err.message : "Writing review could not finish." });
                      } finally {
                        setReviewing(false);
                      }
                    }}>{reviewing ? "Reviewing…" : "Review wording with AI"}</button>
                    {draft.diff_items.length > 0 && (
                      <DiffStudioPanel diffItems={draft.diff_items} saving={status === "saving"}
                        onUpdateDiffs={async (diff_items) => {
                          const changed = diff_items.filter((item, index) => item.status !== draft.diff_items[index]?.status || item.edited_text !== draft.diff_items[index]?.edited_text);
                          change({ diff_items, tailored_content: applyDiffDecisionsToContent(draft.tailored_content, changed) });
                        }} />
                    )}
                  </div>
                )}
              </section>
            )}
          </div>

          <section aria-label="Live resume preview" className={`${view === "preview" ? "lg:col-span-10 lg:col-start-2" : "hidden lg:col-span-7 lg:block"} studio-desk-bg min-w-0 rounded-3xl border border-border p-3 shadow-sm sm:p-4 print:!block print:border-0 print:bg-white print:p-0`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1 print:hidden">
              <h2 className="font-display text-sm font-bold">Live preview</h2>
              <FitStatusBadge metrics={overflowReport?.metrics} optimizing={optimizing} />
            </div>
            <ResumeRenderer key={draft.template_id} templateId={draft.template_id} spacingMode={draft.spacing_mode} content={draft.tailored_content} syncPrintPageRule onOverflowChange={onOverflow} onOptimizingChange={onOptimizing} />
          </section>
        </div>
      </main>

      <dialog ref={shareDialog} onClose={() => setSharing(false)} aria-labelledby="share-resume-title"
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(38rem,calc(100%-2rem))] overflow-y-auto rounded-3xl border border-border bg-elevated p-4 text-ink shadow-2xl backdrop:bg-black/50 sm:p-6 print:hidden">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-border/80 pb-3">
          <h2 id="share-resume-title" className="font-display text-xl font-bold">Share resume</h2>
          <button type="button" aria-label="Close sharing" className={smallButton} onClick={() => shareDialog.current?.close()}>
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        {sharing && <PublicationPanel resume={draft} saved={status === "saved"} />}
      </dialog>
    </div>
  );
}

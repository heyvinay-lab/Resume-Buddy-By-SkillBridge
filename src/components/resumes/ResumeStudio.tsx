"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, CheckCircle2, ChevronDown, Copy, MoreHorizontal, Printer, Redo2, Share2, Undo2, X } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { DiffStudioPanel } from "@/components/resumes/DiffStudioPanel";
import { PublicationPanel } from "@/components/resumes/PublicationPanel";
import { inputClass, ResumeFields, smallButton } from "@/components/resumes/ResumeFields";
import { useResumeDraft } from "@/components/resumes/useResumeDraft";
import { ResumeRenderer, type OverflowReport } from "@/components/templates/ResumeRenderer";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { useToast } from "@/components/ui/ToastProvider";
import { applyDiffDecisionsToContent } from "@/lib/ai/verify-tailoring";
import { apiFetch, createResume, fetchResumeById } from "@/lib/api/client";
import { SNAPPY_SPRING } from "@/lib/motion";
import { DEFAULT_RESUME_LAYOUT } from "@/lib/resume/document";
import { resolveEffectiveSpacing } from "@/lib/resume/spacing-preference";
import type { ResumeLayout, ResumeTemplateId, SpacingMode, TailoredResume } from "@/types/resume";
import { AtsScorePanel } from "./AtsScorePanel";

type StudioView = "content" | "suggestions" | "analysis" | "share" | "preview";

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

  return <AppShell title="Resume studio" maxWidth="7xl" hidePageHeader>
    {error ? <div className="rounded-xl border border-border p-5">
      <h1 className="text-xl font-semibold">Could not open this resume</h1>
      <p className="mt-2 text-sm text-ink-muted" role="alert">{error}</p>
      <Link href="/dashboard" className="mt-4 inline-block font-semibold hover:underline">Back to My Resumes</Link>
    </div> : resume && resume.id === id && resume.user_id === uid
      ? <StudioEditor key={`${resume.id}:${resume.user_id}`} initial={resume} initialView={initialView} />
      : <div role="status" className="grid gap-3"><span className="sr-only">Loading resume</span><div className="h-17 animate-pulse rounded-xl bg-surface" /><div className="h-72 animate-pulse rounded-xl bg-surface" /></div>}
  </AppShell>;
}

function StudioEditor({ initial, initialView }: { initial: TailoredResume; initialView: StudioView }) {
  const router = useRouter();
  const { showToast } = useToast();
  const editor = useResumeDraft(initial);
  const { draft, change, status, error, flush, undo, redo, canUndo, canRedo } = editor;
  const [view, setView] = useState<Exclude<StudioView, "share">>(initialView === "share" ? "content" : initialView);
  const [sharing, setSharing] = useState(initialView === "share");
  const shareDialog = useRef<HTMLDialogElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [copying, setCopying] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const copyId = useRef<string | null>(null);
  const onOverflow = useCallback((report: OverflowReport) => setOverflow(report.overflows), []);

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
  const updateLayout = (patch: Partial<ResumeLayout>) => change({
    tailored_content: { ...draft.tailored_content, layout: { ...layout, ...patch } },
  });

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

  const statusText = {
    saved: "All changes saved", pending: "Unsaved changes", saving: "Saving…",
    failed: "Save failed", conflict: "Save conflict",
  }[status];
  const views = [
    ["content", "Edit"], ["preview", "Preview"], ["suggestions", "AI Edits"], ["analysis", "ATS & Gaps"],
  ] as const;
  const templateName = TEMPLATE_REGISTRY.find(({ id }) => id === draft.template_id)?.name;

  return <div className="workspace-enter">
    <header className="mb-4 space-y-2.5 rounded-2xl border border-border bg-surface p-3.5 shadow-2xs dark:border-white/[0.08] print:hidden sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <Link href="/dashboard" className="inline-flex min-h-7 items-center gap-1.5 font-semibold text-ink-muted hover:text-ink hover:underline"
          onClick={(event) => {
            if (status !== "saved" && !window.confirm("This resume has unsaved changes. Leave it open until saving finishes, or leave now?")) event.preventDefault();
          }}>
          <ArrowLeft aria-hidden="true" className="size-3.5" />My Resumes
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${status === "saved"
            ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-200"
            : status === "failed" || status === "conflict"
              ? "border-red-200 bg-red-50 text-red-800 dark:border-red-400/20 dark:bg-red-500/10 dark:text-red-200"
              : "border-border bg-canvas text-ink-muted dark:border-white/10"}`} role="status">
            {status === "saved" && <CheckCircle2 aria-hidden="true" className="size-3.5" />}
            {statusText}
          </span>
          {status === "pending" && <button type="button" className={smallButton} onClick={() => void flush()}>Save now</button>}
          {status === "failed" && <button type="button" className={smallButton} onClick={() => void flush()}>Retry save</button>}
          {status === "conflict" && <button type="button" className={smallButton} onClick={() => {
            if (window.confirm("Reload the saved version and discard the edits in this tab?")) window.location.reload();
          }}>Reload saved version</button>}
          {error && <span className="text-ink-muted">{error}</span>}
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1 basis-52">
          <h1 className="sr-only">Resume studio</h1>
          <label className="grid gap-1.5 text-xs font-semibold text-ink-muted">
            Resume name
            <input type="text" maxLength={200} value={draft.title} onChange={(event) => change({ title: event.target.value })}
              className="min-h-10 w-full min-w-0 rounded-xl border border-border bg-canvas/60 px-3 font-display text-base font-bold text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-purple-400" />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <details className="relative" onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }}>
            <summary aria-label="More editor actions" className={`${smallButton} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
              <MoreHorizontal aria-hidden="true" className="size-4" />
            </summary>
            <div className="absolute top-full left-0 z-30 mt-2 grid min-w-32 gap-1 rounded-xl border border-border bg-elevated p-1.5 shadow-lg dark:border-white/10 sm:right-0 sm:left-auto">
              <button type="button" disabled={!canUndo} className={smallButton} onClick={undo}><Undo2 aria-hidden="true" className="size-4" />Undo</button>
              <button type="button" disabled={!canRedo} className={smallButton} onClick={redo}><Redo2 aria-hidden="true" className="size-4" />Redo</button>
              <button type="button" className={smallButton} disabled={copying} onClick={saveCopy}><Copy aria-hidden="true" className="size-4" />Duplicate</button>
            </div>
          </details>
          <button type="button" className={smallButton} onClick={() => setSharing(true)}>
            <Share2 aria-hidden="true" className="size-4" />Share
          </button>
          <button type="button" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-canvas shadow-sm transition hover:opacity-85 active:scale-[0.98]"
            onClick={() => {
              setView("preview");
              window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.print()));
            }}><Printer aria-hidden="true" className="size-4" />Save as PDF</button>
        </div>
      </div>
    </header>

    <div className="grid items-start gap-4 lg:grid-cols-12 lg:gap-x-6 print:block">
      <div className={`min-w-0 space-y-3 print:hidden ${view === "preview" ? "lg:col-span-10 lg:col-start-2" : "lg:col-span-5 lg:rounded-3xl lg:border lg:border-border lg:bg-surface lg:p-4 lg:shadow-2xs"}`}>
        <div className={`flex w-fit max-w-full flex-wrap gap-0.5 rounded-2xl border border-border bg-surface p-1 shadow-2xs ${view !== "preview" ? "lg:grid lg:w-full lg:grid-cols-3 lg:bg-canvas" : ""}`} role="group" aria-label="Workspace view">
          {views.map(([key, label]) => {
            const active = view === key;
            return <button type="button" key={key} aria-pressed={active}
              className={`relative isolate min-h-9 rounded-xl px-2.5 text-xs font-semibold sm:px-4 ${key === "preview" && view !== "preview" ? "lg:hidden" : ""}
                ${active ? "text-accent dark:text-purple-300" : "text-ink-muted hover:text-ink"}`}
              onClick={() => setView(key)}>
              {active && <motion.span layoutId="studio-view-pill" transition={SNAPPY_SPRING} className="absolute inset-0 -z-10 rounded-xl border border-accent/20 bg-accent-soft" />}
              {label}
            </button>;
          })}
        </div>

        {view !== "preview" && <section className="min-w-0 rounded-3xl border border-border bg-surface p-3 shadow-2xs sm:p-4 lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none" aria-label="Editing controls">
          {view === "content" && <div className="space-y-3">
            <details className="group rounded-2xl border border-border bg-canvas/45">
              <summary className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl px-3.5 py-3 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0">
                  <span className="block font-display text-sm font-bold">Layout and typography</span>
                  <span className="mt-0.5 block text-xs text-ink-muted">{templateName}</span>
                </span>
                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-ink-muted transition group-open:rotate-180" />
              </summary>
              <div className="grid gap-3 border-t border-border/80 p-3.5 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm font-medium">Template
                    <select className={inputClass} value={draft.template_id} onChange={(event) => change({ template_id: event.target.value as ResumeTemplateId })}>
                      {TEMPLATE_REGISTRY.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm font-medium">Spacing preset
                    <select className={inputClass} value={draft.spacing_mode} onChange={(event) => change({ spacing_mode: event.target.value as SpacingMode })}>
                      <option value="auto">Auto Fit</option><option value="compact">Compact</option><option value="standard">Standard</option><option value="relaxed">Relaxed</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm font-medium">Typeface
                    <select className={inputClass} value={layout.font} onChange={(event) => updateLayout({ font: event.target.value as ResumeLayout["font"] })}>
                      <option value="default">Template default</option><option value="serif">Serif</option><option value="mono">Monospace</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm font-medium">Accent color
                    <input type="color" className="h-11 w-20 rounded-lg border border-border bg-canvas p-1" value={layout.accent_color}
                      onChange={(event) => updateLayout({ accent_color: event.target.value })} />
                  </label>
                  {([
                    ["font_size", "Type size", 9, 14, 0.5, "pt"],
                    ["margin_mm", "Page margins", 8, 25, 1, "mm"],
                    ["section_gap", "Section spacing", 6, 24, 1, "px"],
                  ] as const).map(([key, label, min, max, step, unit]) => <label key={key} className="grid gap-1 text-sm font-medium sm:col-span-2">
                    <span>{label} ({layout[key]} {unit})</span>
                    <input className="h-8 accent-accent" type="range" min={min} max={max} step={step} value={layout[key]}
                      onChange={(event) => updateLayout({ [key]: event.target.valueAsNumber })} />
                  </label>)}
              </div>
            </details>
            <ResumeFields content={draft.tailored_content} template={draft.template_id} userId={draft.user_id}
              onChange={(tailored_content) => change({ tailored_content })} />
          </div>}
          {view === "analysis" && <AtsScorePanel resume={draft} />}
          {view === "suggestions" && <div className="space-y-4">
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
                } else showToast({ type: "info", message: "No supported wording changes found." });
              } catch (err) {
                showToast({ type: "error", message: err instanceof Error ? err.message : "Writing review could not finish." });
              } finally {
                setReviewing(false);
              }
            }}>{reviewing ? "Reviewing…" : "Review wording with AI"}</button>
            {draft.diff_items.length > 0 && <DiffStudioPanel diffItems={draft.diff_items} saving={status === "saving"}
              onUpdateDiffs={async (diff_items) => {
                const changed = diff_items.filter((item, index) => item.status !== draft.diff_items[index]?.status || item.edited_text !== draft.diff_items[index]?.edited_text);
                change({ diff_items, tailored_content: applyDiffDecisionsToContent(draft.tailored_content, changed) });
              }} />}
          </div>}

        </section>}
      </div>

      <section aria-label="Live resume preview" className={`${view === "preview" ? "lg:col-span-10 lg:col-start-2" : "hidden lg:col-span-7 lg:block"} studio-desk-bg min-w-0 rounded-3xl border border-border p-3 shadow-sm sm:p-4 print:!block print:border-0 print:bg-white print:p-0`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1 print:hidden">
          <h2 className="font-display text-sm font-bold">Live preview</h2>
          <p className="text-xs text-ink-muted" role="status">{overflow ? "Continues onto additional A4 pages" : "Fits one A4 page"}</p>
        </div>
        <ResumeRenderer key={draft.template_id} templateId={draft.template_id} spacingMode={draft.spacing_mode} content={draft.tailored_content} onOverflowChange={onOverflow} />
      </section>
    </div>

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
  </div>;
}

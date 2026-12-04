"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Copy, Printer, Redo2, Undo2 } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { DiffStudioPanel } from "@/components/resumes/DiffStudioPanel";
import { PublicationPanel } from "@/components/resumes/PublicationPanel";
import { inputClass, ResumeFields, smallButton, TextField } from "@/components/resumes/ResumeFields";
import { useResumeDraft } from "@/components/resumes/useResumeDraft";
import { ResumeRenderer, type OverflowReport } from "@/components/templates/ResumeRenderer";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { useToast } from "@/components/ui/ToastProvider";
import { applyDiffDecisionsToContent } from "@/lib/ai/verify-tailoring";
import { apiFetch, createResume, fetchResumeById } from "@/lib/api/client";
import { DEFAULT_RESUME_LAYOUT } from "@/lib/resume/document";
import { resolveEffectiveSpacing } from "@/lib/resume/spacing-preference";
import type { ResumeLayout, ResumeTemplateId, SpacingMode, TailoredResume } from "@/types/resume";
import { AtsScorePanel } from "./AtsScorePanel";

type StudioView = "content" | "design" | "suggestions" | "analysis" | "share" | "preview";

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
  const [panel, setPanel] = useState<Exclude<StudioView, "preview">>(initialView === "preview" ? "content" : initialView);
  const [mobile, setMobile] = useState<"edit" | "preview">(initialView === "preview" ? "preview" : "edit");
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
  const panels = [
    ["content", "Content"], ["design", "Design"], ["analysis", "Analysis"], ["share", "Share"],
    ["suggestions", "AI suggestions"],
  ] as Array<[Exclude<StudioView, "preview">, string]>;

  return <div>
    <header className="mb-4 flex flex-wrap items-end justify-between gap-3 print:hidden">
      <div className="grid flex-1 gap-1 sm:max-w-sm">
        <Link href="/dashboard" className="inline-flex w-fit min-h-8 items-center gap-1 text-xs font-semibold text-ink-muted hover:underline"
          onClick={(event) => {
            if (status !== "saved" && !window.confirm("This resume has unsaved changes. Leave it open until saving finishes, or leave now?")) event.preventDefault();
          }}>
          <ArrowLeft className="size-4" />My Resumes
        </Link>
        <h1 className="sr-only">Resume studio</h1>
        <TextField label="Resume name" max={200} value={draft.title} onChange={(title) => change({ title })} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Undo" title="Undo" disabled={!canUndo} className={smallButton} onClick={undo}><Undo2 className="size-4" /></button>
        <button type="button" aria-label="Redo" title="Redo" disabled={!canRedo} className={smallButton} onClick={redo}><Redo2 className="size-4" /></button>
        <button type="button" className={smallButton} disabled={copying} onClick={saveCopy}><Copy className="size-4" />Duplicate</button>
        <button type="button" className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-accent px-3 text-sm font-semibold text-white"
          onClick={() => {
            setMobile("preview");
            window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.print()));
          }}><Printer className="size-4" />Save as PDF</button>
      </div>
    </header>

    <div className="mb-4 flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1 text-sm print:hidden">
      <span className={status === "failed" || status === "conflict" ? "font-semibold text-red-700 dark:text-red-300" : "font-medium text-ink-muted"} role="status">{statusText}</span>
      {status === "failed" && <button type="button" className={smallButton} onClick={() => void flush()}>Retry save</button>}
      {status === "conflict" && <button type="button" className={smallButton} onClick={() => {
        if (window.confirm("Reload the saved version and discard the edits in this tab?")) window.location.reload();
      }}>Reload saved version</button>}
      {error && <span className="text-ink-muted">{error}</span>}
    </div>

    <div className="mb-3 grid grid-cols-2 gap-2 lg:hidden print:hidden" aria-label="Workspace view">
      {(["edit", "preview"] as const).map((view) => <button type="button" key={view} aria-pressed={mobile === view}
        className={`${smallButton} capitalize ${mobile === view ? "bg-accent-soft" : "bg-surface"}`} onClick={() => setMobile(view)}>{view}</button>)}
    </div>

    <div className="grid items-start gap-4 lg:grid-cols-[minmax(340px,0.85fr)_minmax(0,1.15fr)] print:block">
      <section className={`${mobile === "preview" ? "hidden lg:block" : ""} min-w-0 rounded-xl border border-border bg-surface p-3 print:hidden sm:p-4`} aria-label="Editing controls">
        <div className="mb-4 flex flex-wrap gap-1.5" aria-label="Editor panels">
          {panels.map(([view, label]) => <button type="button" key={view} className={`${smallButton} ${view === panel ? "bg-accent-soft" : ""}`}
            aria-pressed={view === panel} onClick={() => setPanel(view)}>{label}</button>)}
        </div>
        {panel === "content" && <ResumeFields content={draft.tailored_content} template={draft.template_id} userId={draft.user_id}
          onChange={(tailored_content) => change({ tailored_content })} />}
        {panel === "design" && <div className="grid gap-3">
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
          ] as const).map(([key, label, min, max, step, unit]) => <label key={key} className="grid gap-1 text-sm font-medium">
            <span>{label} ({layout[key]} {unit})</span>
            <input className="h-8 accent-accent" type="range" min={min} max={max} step={step} value={layout[key]}
              onChange={(event) => updateLayout({ [key]: event.target.valueAsNumber })} />
          </label>)}
        </div>}
        {panel === "share" && <PublicationPanel resume={draft} saved={status === "saved"} />}
        {panel === "analysis" && <AtsScorePanel resume={draft} />}
        {panel === "suggestions" && <div className="space-y-4">
          <p className="text-sm leading-6 text-ink-muted">Review wording suggestions against your original text. This sends the visible summary and a selection of bullets to the configured AI provider.</p>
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

      </section>

      <section aria-label="Live resume preview" className={`${mobile === "edit" ? "hidden lg:block" : ""} min-w-0 rounded-xl border border-border bg-elevated p-2 sm:p-4 print:!block print:border-0 print:bg-white print:p-0`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1 print:hidden">
          <h2 className="text-sm font-semibold">Live preview</h2>
          <p className="text-xs text-ink-muted" role="status">{overflow ? "Continues onto additional A4 pages" : "Fits one A4 page"}</p>
        </div>
        <ResumeRenderer key={draft.template_id} templateId={draft.template_id} spacingMode={draft.spacing_mode} content={draft.tailored_content} onOverflowChange={onOverflow} />
      </section>
    </div>
  </div>;
}

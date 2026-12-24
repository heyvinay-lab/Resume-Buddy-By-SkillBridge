"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Maximize2,
  Minimize2,
  Minus,
  PenLine,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { useOptionalQueryClient } from "@/components/providers/QueryProvider";
import {
  EditorHeader,
  type EditorView,
} from "@/components/navigation/EditorHeader";
import type { AssistGoal, AssistScope } from "@/components/resumes/AiEditsPanel";
import { ResumeFields, smallButton } from "@/components/resumes/ResumeFields";
import { useResumeDraft } from "@/components/resumes/useResumeDraft";
import { FitStatusBadge } from "@/components/templates/FitStatusBadge";
import { resolveActiveTemplateId } from "@/components/templates/registry";
import { ResumeRenderer, type OverflowReport } from "@/components/templates/ResumeRenderer";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { useToast } from "@/components/ui/ToastProvider";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { applyDiffDecisionsToContent } from "@/lib/ai/verify-tailoring";
import { buildConflictCopyPayload } from "@/lib/resume/draft-controller";
import {
  apiFetch,
  ApiClientError,
  createResume,
  deleteResumeById,
  fetchResumeById,
} from "@/lib/api/client";
import { SNAPPY_SPRING } from "@/lib/motion";
import { syncCreatedResumeCache, syncDeletedResumeCache } from "@/lib/query/cache-sync";
import { queryKeys } from "@/lib/query/query-keys";
import { resolveResumeAnalysis } from "@/lib/resume/analysis-engine";
import { DEFAULT_RESUME_LAYOUT } from "@/lib/resume/document";
import type { PostExportValidationReport } from "@/lib/resume/pdf-validator";
import { safeRandomUuid } from "@/lib/uuid";
import { triggerPrintPdfExport } from "@/lib/resume/export-pdf";
import { deleteLocalResumeDraft } from "@/lib/resume/local-drafts";
import {
  buildLayoutCustomizationPatch,
  buildResetFormattingPatch,
  buildSpacingModePatch,
  resolveEffectiveSpacing,
} from "@/lib/resume/spacing-preference";
import type { ResumeLayout, SpacingMode, TailoredResume } from "@/types/resume";

const AiEditsPanel = dynamic(
  () => import("@/components/resumes/AiEditsPanel").then((mod) => mod.AiEditsPanel),
  { ssr: false }
);
const AtsScorePanel = dynamic(
  () => import("./AtsScorePanel").then((mod) => mod.AtsScorePanel),
  { ssr: false }
);
const LayoutControlsPanel = dynamic(
  () =>
    import("@/components/resumes/LayoutControlsPanel").then(
      (mod) => mod.LayoutControlsPanel
    ),
  { ssr: false }
);
const PublicationPanel = dynamic(
  () =>
    import("@/components/resumes/PublicationPanel").then(
      (mod) => mod.PublicationPanel
    ),
  { ssr: false }
);

type StudioView = EditorView | "share";

export function ResumeStudio({ id, initialView }: { id: string; initialView: StudioView }) {
  const { user } = useAuth();
  const uid = user?.uid;

  const resumeQuery = useQuery({
    queryKey: uid ? queryKeys.resume(uid, id) : ["user", "__none__", "resume", id],
    queryFn: ({ signal }) => fetchResumeById(id, undefined, signal),
    enabled: Boolean(uid && id),
    staleTime: 60_000,
  });

  const resume = useMemo(
    () => (resumeQuery.data?.resume ? resolveEffectiveSpacing(resumeQuery.data.resume) : null),
    [resumeQuery.data]
  );
  const queryError = resumeQuery.error;
  const error = queryError instanceof Error ? queryError.message : "";
  const errorStatus = queryError instanceof ApiClientError ? queryError.status : null;

  return (
    <AppShell title="Resume studio" maxWidth="7xl" hidePageHeader hideWorkspaceNav>
      {error ? (
        <div
          role="alert"
          className="mx-auto mt-10 max-w-xl rounded-2xl border border-border bg-surface p-6 shadow-sm dark:border-white/[0.1]"
        >
          <h1 className="font-display text-xl font-bold text-ink">
            {errorStatus === 401
              ? "Your session expired"
              : errorStatus === 404
                ? "Resume not found"
                : "Could not open this resume"}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {errorStatus === 404
              ? "This resume may have been deleted or belongs to a different account."
              : error}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {errorStatus === 401 ? (
              <Link
                href={`/sign-in?redirect=${encodeURIComponent(`/resumes/${id}`)}`}
                className="inline-flex min-h-10 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink transition hover:bg-primary-hover"
              >
                Sign in again
              </Link>
            ) : errorStatus !== 404 ? (
              <button
                type="button"
                onClick={() => void resumeQuery.refetch()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink transition hover:bg-primary-hover"
              >
                <RefreshCw aria-hidden="true" className="size-3.5" />
                <span>Try again</span>
              </button>
            ) : null}
            <Link
              href="/dashboard"
              className="inline-flex min-h-10 items-center rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent dark:border-white/[0.1] dark:hover:text-emerald-300"
            >
              Back to My Resumes
            </Link>
          </div>
        </div>
      ) : resume && resume.id === id && resume.user_id === uid ? (
        <StudioEditor key={`${resume.id}:${resume.user_id}`} initial={resume} initialView={initialView} />
      ) : (
        <div className="print:hidden">
          <div className="px-3 pt-3 sm:px-6 sm:pt-4">
            <div className="mx-auto h-14 max-w-[1600px] motion-safe:animate-pulse rounded-full border border-border/80 bg-surface/95 shadow-[0_2px_10px_-4px_rgba(20,20,19,0.06)] sm:h-[58px] dark:border-white/[0.1] dark:bg-[#14141B]" />
          </div>
          <div className="mx-auto mt-4 grid max-w-[1600px] gap-4 px-4 lg:grid-cols-12 lg:px-6">
            <div className="flex h-96 items-center justify-center rounded-3xl border border-border/80 bg-surface lg:col-span-5">
              <BrandLoader variant="card" label="Opening your resume studio…" />
            </div>
            <div className="hidden h-96 motion-safe:animate-pulse rounded-3xl bg-surface lg:col-span-7 lg:block" />
          </div>
        </div>
      )}
    </AppShell>
  );
}

function StudioEditor({ initial, initialView }: { initial: TailoredResume; initialView: StudioView }) {
  const router = useRouter();
  const queryClient = useOptionalQueryClient();
  const { showToast } = useToast();
  const onLocalRecovered = useCallback(() => {
    showToast({
      type: "info",
      message: "Restored unsaved local edits from this device.",
    });
  }, [showToast]);
  const editor = useResumeDraft(initial, {
    uid: initial.user_id,
    onLocalRecovered,
  });
  const {
    draft,
    change,
    status,
    statusPresentation,
    error,
    conflictInfo,
    conflictBranches,
    selectedBranchKey,
    selectConflictBranch,
    keepServerVersion,
    flush,
    undo,
    redo,
    canUndo,
    canRedo,
  } = editor;
  const [conflictOpen, setConflictOpen] = useState(false);
  const [conflictBusy, setConflictBusy] = useState(false);
  const [conflictActionError, setConflictActionError] = useState("");

  useKeyboardShortcuts({
    onSave: () => {
      void flush({ manual: true });
    },
    onUndo: () => {
      if (canUndo) undo();
    },
    onRedo: () => {
      if (canRedo) redo();
    },
  });
  const [view, setView] = useState<EditorView>(initialView === "share" ? "content" : initialView);
  const [sharing, setSharing] = useState(initialView === "share");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const shareDialog = useRef<HTMLDialogElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const [overflowReport, setOverflowReport] = useState<OverflowReport | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [copying, setCopying] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const [fitScale, setFitScale] = useState(1);
  const [fitMode, setFitMode] = useState<"width" | "page">("width");
  const [mobileFullscreen, setMobileFullscreen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pdfReport, setPdfReport] = useState<PostExportValidationReport | null>(null);
  const copyId = useRef<string | null>(null);
  const draftRef = useRef(draft);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const scrollByViewRef = useRef<Partial<Record<EditorView, number>>>({});
  const pinchStateRef = useRef<{ dist: number; startZoom: number } | null>(null);
  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  // Collapse mobile bottom bar cleanly when on-screen virtual keyboard opens
  useEffect(() => {
    if (typeof window === "undefined") return;
    const vv = window.visualViewport;
    const checkViewport = () => {
      if (vv) {
        const dropped = window.innerHeight - vv.height > 150;
        setKeyboardOpen(dropped);
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (
        window.innerWidth < 1024 &&
        (target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement)
      ) {
        if (vv && window.innerHeight - vv.height > 120) {
          setKeyboardOpen(true);
        }
      }
    };
    const onFocusOut = () => {
      window.setTimeout(() => {
        if (!vv || window.innerHeight - vv.height <= 120) {
          setKeyboardOpen(false);
        }
      }, 120);
    };

    vv?.addEventListener("resize", checkViewport);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      vv?.removeEventListener("resize", checkViewport);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  const switchView = useCallback((nextView: EditorView) => {
    setView((prev) => {
      if (typeof window !== "undefined") {
        scrollByViewRef.current[prev] = window.scrollY;
      }
      if (nextView !== "preview") {
        setMobileFullscreen(false);
      }
      return nextView;
    });
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        const savedY = scrollByViewRef.current[nextView] ?? 0;
        window.scrollTo({ top: savedY, behavior: "instant" as ScrollBehavior });
      });
    }
  }, []);

  const onOverflow = useCallback((report: OverflowReport) => {
    setOverflowReport(report);
    const total = report.metrics?.pageCount ?? 1;
    setCurrentPage((prev) => Math.min(Math.max(1, prev), Math.max(1, total)));
  }, []);
  const onOptimizing = useCallback((busy: boolean) => setOptimizing(busy), []);
  const zoomPct = Math.round((manualZoom ?? fitScale) * 100);
  const totalPages = overflowReport?.metrics?.pageCount ?? 1;

  const jumpToPage = useCallback((targetPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, targetPage));
    setCurrentPage(clamped);
    const el = previewContainerRef.current?.querySelector<HTMLElement>(
      `[data-rb-screen-page="${clamped}"]`
    );
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [totalPages]);

  const handleToggleDoubleTapZoom = useCallback(() => {
    setManualZoom((prev) => (prev === null ? 1 : null));
  }, []);

  const handleTouchStart = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (event.touches.length === 2) {
        const dx = event.touches[0].clientX - event.touches[1].clientX;
        const dy = event.touches[0].clientY - event.touches[1].clientY;
        pinchStateRef.current = {
          dist: Math.hypot(dx, dy),
          startZoom: manualZoom ?? fitScale,
        };
      }
    },
    [fitScale, manualZoom]
  );

  const handleTouchMove = useCallback((event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 2 || !pinchStateRef.current) return;
    const dx = event.touches[0].clientX - event.touches[1].clientX;
    const dy = event.touches[0].clientY - event.touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    if (pinchStateRef.current.dist > 10) {
      const ratio = dist / pinchStateRef.current.dist;
      const next = Math.max(
        0.4,
        Math.min(2.2, Math.round(pinchStateRef.current.startZoom * ratio * 100) / 100)
      );
      setManualZoom(next);
    }
  }, []);

  const handleTouchEnd = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (event.touches.length < 2) {
        pinchStateRef.current = null;
      }
      if (event.touches.length === 0 && event.changedTouches.length === 1) {
        const now = Date.now();
        if (now - lastTapRef.current < 280) {
          lastTapRef.current = 0;
          handleToggleDoubleTapZoom();
        } else {
          lastTapRef.current = now;
        }
      }
    },
    [handleToggleDoubleTapZoom]
  );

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

  useEffect(() => {
    if (confirmDelete && !deleteDialog.current?.open) deleteDialog.current?.showModal();
  }, [confirmDelete]);

  useEffect(() => {
    if (view !== "preview" || sharing || confirmDelete) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileFullscreen(false);
        setView("content");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view, sharing, confirmDelete]);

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

  const handleFitToOnePage = () => {
    const metrics = overflowReport?.metrics;
    const prevSpacingMode = draft.spacing_mode;
    const prevLayout = structuredClone(layout);
    const revertFit = () => {
      const current = draftRef.current;
      change({
        spacing_mode: prevSpacingMode,
        tailored_content: {
          ...current.tailored_content,
          layout: prevLayout,
        },
      });
    };

    if (draft.spacing_mode !== "auto") {
      handleSpacingModeChange("auto");
      showToast({
        type: "success",
        message: "Applied Smart Auto-Fit to balance the A4 sheet.",
        durationMs: 6500,
        actionLabel: "Undo",
        onAction: revertFit,
      });
      return;
    }
    if (metrics?.overflows || (metrics?.pageCount ?? 1) >= 2) {
      handleSpacingModeChange("compact");
      showToast({
        type: "info",
        message: "Switched to Compact Fit to fit cleanly on 1 page.",
        durationMs: 6500,
        actionLabel: "Undo",
        onAction: revertFit,
      });
      return;
    }
    showToast({ type: "info", message: "Resume is already fitted cleanly." });
  };

  const unifiedAnalysis = useMemo(
    () =>
      resolveResumeAnalysis({
        resumeId: draft.id,
        resumeVersion: draft.revision,
        content: draft.tailored_content,
        templateId: draft.template_id,
        spacingMode: draft.spacing_mode,
        jobDescription: draft.job_description,
        baselineContent: draft.analysis_source,
        fitMetrics: overflowReport?.metrics ?? null,
        pdfReport,
      }),
    [
      draft.id,
      draft.revision,
      draft.tailored_content,
      draft.template_id,
      draft.spacing_mode,
      draft.job_description,
      draft.analysis_source,
      overflowReport?.metrics,
      pdfReport,
    ]
  );

  const atsScore = unifiedAnalysis.atsCompatibility.score;
  const pendingDiffCount = draft.diff_items.filter((d) => d.status === "pending").length;

  const saveCopy = async () => {
    if (copying) return;
    setCopying(true);
    copyId.current ??= safeRandomUuid();
    try {
      const payload = buildConflictCopyPayload(
        draft,
        copyId.current,
        resolveActiveTemplateId(draft.template_id)
      );
      const copy = await createResume(payload);
      syncCreatedResumeCache(queryClient, initial.user_id, copy.resume);
      router.push(`/resumes/${copy.resume.id}`);
    } catch (err) {
      showToast({ type: "error", message: err instanceof Error ? err.message : "Could not save a copy." });
    } finally {
      setCopying(false);
    }
  };

  const handleDeleteResume = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteResumeById(draft.id);
      syncDeletedResumeCache(queryClient, initial.user_id, draft.id);
      await deleteLocalResumeDraft(initial.user_id, draft.id).catch(() => undefined);
      deleteDialog.current?.close();
      showToast({ type: "success", message: "Resume deleted." });
      router.push("/dashboard");
    } catch (err) {
      showToast({
        type: "error",
        message: err instanceof Error ? err.message : "Could not delete resume.",
      });
      setDeleting(false);
    }
  };

  const waitForPreviewReady = useCallback(async () => {
    const renderer = document.querySelector<HTMLElement>('[data-rb-renderer="true"]');
    if (!renderer || renderer.clientWidth <= 0) {
      setView("preview");
    }
    for (let attempt = 0; attempt < 45; attempt += 1) {
      const node = document.querySelector<HTMLElement>('[data-rb-renderer="true"]');
      if (
        node &&
        node.clientWidth > 0 &&
        node.getAttribute("data-rb-ready") === "true"
      ) {
        await new Promise<void>((resolve) =>
          window.requestAnimationFrame(() =>
            window.requestAnimationFrame(() => resolve())
          )
        );
        return;
      }
      await new Promise<void>((resolve) => window.setTimeout(resolve, 40));
    }
  }, []);

  const handleExportPdf = useCallback(async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const current = draftRef.current;
      await triggerPrintPdfExport({
        content: current.tailored_content,
        resumeTitle: current.title,
        kind: current.kind,
        beforePrint: waitForPreviewReady,
        onStatusChange: (nextStatus, msg) => {
          if (nextStatus === "error" && msg) {
            showToast({ type: "error", message: msg });
          } else if (nextStatus === "ready" && msg) {
            showToast({ type: "info", message: msg, durationMs: 5500 });
          }
        },
      });
    } finally {
      setExportingPdf(false);
    }
  }, [exportingPdf, showToast, waitForPreviewReady]);

  useEffect(() => {
    const onStudioCommand = (event: Event) => {
      const detail = (event as CustomEvent<{ action?: string }>).detail;
      const action = detail?.action;
      if (action === "open-edit") switchView("content");
      else if (action === "open-design") switchView("design");
      else if (action === "open-ai") switchView("suggestions");
      else if (action === "open-ats") switchView("analysis");
      else if (action === "export-pdf") void handleExportPdf();
    };
    window.addEventListener("rb-studio-command", onStudioCommand);
    return () => window.removeEventListener("rb-studio-command", onStudioCommand);
  }, [switchView, handleExportPdf]);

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

  const handleRunAiReview = async (goal: AssistGoal, scope: AssistScope) => {
    setReviewing(true);
    try {
      const metrics = overflowReport?.metrics;
      const computedOverflowMm =
        metrics && (metrics.overflows || metrics.pageCount >= 2)
          ? Math.max(
              1,
              Math.round(metrics.heightMm - (metrics.paperSize === "letter" ? 279.4 : 297))
            )
          : undefined;
      const result = await apiFetch<{
        count: number;
        estimated_words_saved?: number;
        removed_count?: number;
      }>(
        `/api/resumes/${draft.id}/assist`,
        {
          method: "POST",
          body: JSON.stringify({
            revision: draft.revision ?? 0,
            goal,
            scope,
            page_count: totalPages,
            overflow_mm: computedOverflowMm,
            spacing_mode: draft.spacing_mode,
          }),
        }
      );
      if (result.count) {
        router.replace(`/resumes/${draft.id}?view=suggestions`);
        editor.reload((await fetchResumeById(draft.id)).resume);
        const savedWords = result.estimated_words_saved ?? 0;
        showToast({
          type: "success",
          message:
            goal === "concise" && savedWords > 0
              ? `Prepared ${result.count} 1-page cut${result.count === 1 ? "" : "s"} (-${savedWords} words). Review & accept to trim Page 2.`
              : `Added ${result.count} wording suggestion${result.count === 1 ? "" : "s"}.`,
        });
      } else {
        showToast({
          type: "info",
          message:
            goal === "concise"
              ? "Bullets are already concise. Try Compact Fit in Design or hide a secondary section to fit on 1 page."
              : "Your bullets already read crisply — no wording changes suggested.",
        });
      }
    } catch (err) {
      showToast({
        type: "error",
        message:
          err instanceof Error ? err.message : "Writing review could not finish.",
      });
    } finally {
      setReviewing(false);
    }
  };

  const leftTabs: ReadonlyArray<{
    key: EditorView;
    label: string;
    mobileLabel: string;
    icon: typeof PenLine;
  }> = [
    { key: "content", label: "Edit", mobileLabel: "Edit", icon: PenLine },
    { key: "design", label: "Design", mobileLabel: "Design", icon: Sliders },
    { key: "suggestions", label: "AI Edits", mobileLabel: "AI", icon: Sparkles },
    { key: "analysis", label: "ATS", mobileLabel: "ATS", icon: ShieldCheck },
    { key: "preview", label: "Preview", mobileLabel: "Preview", icon: Eye },
  ];

  const desktopLeftTabs = leftTabs.filter((t) => t.key !== "preview");

  return (
    <div className="lg:flex lg:h-screen lg:flex-col lg:overflow-hidden print:!block print:!h-auto print:!overflow-visible">
      <h1 className="sr-only">Resume studio: {draft.title || "Untitled resume"}</h1>

      {!mobileFullscreen ? (
        <EditorHeader
          draft={draft}
          status={status}
          statusPresentation={statusPresentation}
          error={error}
          view={view}
          canUndo={canUndo}
          canRedo={canRedo}
          copying={copying}
          deleting={deleting}
          exportingPdf={exportingPdf}
          onChange={change}
          onFlush={() => flush({ manual: true })}
          onUndo={undo}
          onRedo={redo}
          onViewChange={switchView}
          onOpenShare={() => setSharing(true)}
          onExportPdf={handleExportPdf}
          onExportDocx={handleExportDocx}
          onDuplicate={saveCopy}
          onDelete={() => setConfirmDelete(true)}
          onReviewConflict={() => {
            setConflictActionError("");
            setConflictOpen(true);
          }}
        />
      ) : null}

      {status === "conflict" && conflictOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="conflict-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs print:hidden"
        >
          <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-5 shadow-xl dark:border-white/[0.12] dark:bg-[#14141B]">
            <h2 id="conflict-dialog-title" className="font-display text-lg font-bold text-ink">
              Newer version available
            </h2>
            <p className="mt-1.5 text-sm text-ink-muted">
              {conflictInfo?.reason === "offline_stale_base"
                ? "Your offline edits on this device were based on an older revision than the latest saved resume."
                : conflictInfo?.reason === "other_tab"
                  ? "This resume was saved in another tab while you had unsaved edits here."
                  : "A newer revision was saved before your changes finished syncing."}
            </p>
            {conflictBranches.length > 1 ? (
              <div className="mt-3 rounded-xl border border-border bg-canvas/70 p-3 text-xs dark:border-white/[0.08] dark:bg-[#0B0B0F]">
                <p className="font-semibold text-ink">
                  Recovered offline drafts ({conflictBranches.length})
                </p>
                <div className="mt-2 flex flex-col gap-1.5">
                  {conflictBranches.map((branch, idx) => {
                    const active = branch.key === selectedBranchKey;
                    return (
                      <button
                        key={branch.key}
                        type="button"
                        onClick={() => {
                          setConflictActionError("");
                          selectConflictBranch(branch.key);
                        }}
                        aria-pressed={active}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? "border-accent/50 bg-accent-soft text-ink dark:border-emerald-400/50 dark:bg-emerald-500/15"
                            : "border-border bg-surface text-ink-muted hover:text-ink dark:border-white/[0.08]"
                        }`}
                      >
                        <span className="min-w-0 truncate font-medium">
                          {branch.draft.title || `Offline draft ${idx + 1}`}
                        </span>
                        <span className="shrink-0 tabular-nums text-[11px]">
                          base rev {branch.baseRevision}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
            {conflictInfo ? (
              <div className="mt-4 grid gap-3 rounded-xl border border-border bg-canvas/70 p-3.5 text-xs sm:grid-cols-2 dark:border-white/[0.08] dark:bg-[#0B0B0F]">
                <div>
                  <p className="font-semibold text-ink">This device (local)</p>
                  <p className="mt-1 truncate text-ink-muted">Title: {conflictInfo.localTitle}</p>
                  <p className="text-ink-muted tabular-nums">Based on revision {conflictInfo.localRevisionBase}</p>
                </div>
                <div>
                  <p className="font-semibold text-ink">Latest saved version</p>
                  <p className="mt-1 truncate text-ink-muted">Title: {conflictInfo.serverTitle}</p>
                  <p className="text-ink-muted tabular-nums">Revision {conflictInfo.serverRevision}</p>
                </div>
                <div className="sm:col-span-2 border-t border-border/70 pt-2 dark:border-white/[0.08]">
                  <p className="font-semibold text-ink">Changed areas</p>
                  <p className="mt-0.5 text-ink-muted">{conflictInfo.changedAreas.join(", ")}</p>
                </div>
              </div>
            ) : null}
            {conflictActionError ? (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-rose-300/60 bg-rose-50/80 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200"
              >
                {conflictActionError}
              </p>
            ) : null}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={conflictBusy}
                onClick={() => {
                  setConflictActionError("");
                  setConflictOpen(false);
                }}
                className="inline-flex min-h-10 items-center rounded-xl border border-border px-3.5 text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-50 dark:border-white/[0.1]"
              >
                Close
              </button>
              <button
                type="button"
                disabled={copying || conflictBusy}
                onClick={() => {
                  setConflictOpen(false);
                  void saveCopy();
                }}
                className="inline-flex min-h-10 items-center rounded-xl border border-accent/40 bg-accent-soft px-3.5 text-xs font-semibold text-accent hover:bg-accent/15 disabled:opacity-50 dark:text-emerald-300"
              >
                Save my changes as a copy
              </button>
              <button
                type="button"
                disabled={conflictBusy}
                onClick={() => {
                  setConflictBusy(true);
                  setConflictActionError("");
                  void keepServerVersion(selectedBranchKey ?? undefined).then((result) => {
                    setConflictBusy(false);
                    if (result.ok) {
                      setConflictOpen(false);
                    } else {
                      setConflictActionError(result.error);
                    }
                  });
                }}
                className="inline-flex min-h-10 items-center rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-ink hover:bg-primary-hover disabled:opacity-50"
              >
                {conflictBusy ? "Loading latest…" : "Keep latest saved version"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <main
        id="editor-workspace"
        className={`workspace-enter mx-auto flex w-full max-w-[1600px] flex-1 min-h-0 flex-col print:!block print:!h-auto print:!overflow-visible print:max-w-none print:p-0 ${
          mobileFullscreen
            ? "px-1 pt-1 pb-6 lg:overflow-hidden lg:px-6 lg:pb-4"
            : view === "preview"
              ? "px-2 pt-2 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:overflow-hidden lg:px-6 lg:pt-3 lg:pb-4"
              : "px-3 pt-2.5 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:overflow-hidden lg:px-6 lg:pt-3 lg:pb-4"
        }`}
      >
        <div
          className={`${
            view === "preview"
              ? "mx-auto flex w-full max-w-5xl flex-col gap-2.5 lg:h-full lg:min-h-0 lg:gap-3"
              : "grid items-start gap-4 lg:h-full lg:min-h-0 lg:grid-cols-12 lg:items-stretch lg:gap-x-5"
          } print:block`}
        >
          <div
            className={`min-w-0 space-y-3 print:hidden ${
              view === "preview"
                ? "hidden lg:block lg:shrink-0"
                : "lg:col-span-5 lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:space-y-0 lg:rounded-3xl lg:border lg:border-border lg:bg-surface lg:p-4 lg:shadow-2xs dark:lg:border-white/[0.08]"
            }`}
          >
            {/* Desktop Left Rail 4-Tab Segmented Bar (hidden on mobile — replaced by fixed bottom nav) */}
            <div
              className={`hidden w-full max-w-full shrink-0 items-center gap-0.5 rounded-2xl border border-border bg-surface p-1 shadow-2xs lg:flex dark:border-white/[0.08] ${
                view !== "preview" ? "lg:flex-nowrap lg:bg-canvas dark:lg:bg-[#0B0B0F]" : "w-fit"
              }`}
              role="group"
              aria-label="Workspace view"
            >
              {desktopLeftTabs.map(({ key, label }) => {
                const active = view === key;
                const isAts = key === "analysis";
                return (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={active}
                    className={`relative isolate inline-flex min-h-9 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2 text-xs font-semibold transition-colors ${
                      active
                        ? "text-accent dark:text-emerald-300"
                        : "text-ink-muted hover:text-ink"
                    }`}
                    onClick={() => switchView(key)}
                  >
                    {active && (
                      <motion.span
                        layoutId="studio-view-pill"
                        transition={SNAPPY_SPRING}
                        className="absolute inset-0 -z-10 rounded-xl border border-accent/20 bg-accent-soft"
                      />
                    )}
                    {isAts ? (
                      <>
                        <span>{label}</span>
                        {atsScore !== null ? (
                          <span
                            title={
                              unifiedAnalysis.jobMatch !== null
                                ? `ATS Compatibility ${atsScore}/100 · Job Match ${unifiedAnalysis.jobMatch.score}/100`
                                : `ATS Compatibility ${atsScore}/100`
                            }
                            className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-emerald-700 dark:text-emerald-300"
                          >
                            {atsScore}/100
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <span>{label}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {view !== "preview" && (
              <section
                className="rb-thin-scroll min-w-0 max-sm:[&_input]:scroll-mb-28 max-sm:[&_textarea]:scroll-mb-28 sm:border sm:border-border sm:bg-surface sm:shadow-2xs sm:rounded-3xl sm:p-4 lg:mt-3 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:rounded-none lg:border-0 lg:p-0 lg:pr-1 lg:shadow-none dark:border-white/[0.08]"
                aria-label="Editing controls"
              >
                {view === "content" && (
                  <ResumeFields
                    content={draft.tailored_content}
                    template={draft.template_id}
                    userId={draft.user_id}
                    onChange={(tailored_content) => change({ tailored_content })}
                    onNotifyRemoved={(label, onRestore) =>
                      showToast({
                        type: "info",
                        message: `Removed "${label}"`,
                        durationMs: 6000,
                        actionLabel: "Undo",
                        onAction: onRestore,
                      })
                    }
                  />
                )}

                {view === "design" && (
                  <LayoutControlsPanel
                    templateId={draft.template_id}
                    spacingMode={draft.spacing_mode}
                    layout={layout}
                    fitMetrics={overflowReport?.metrics ?? null}
                    onTemplateChange={(template_id) => change({ template_id })}
                    onSpacingModeChange={handleSpacingModeChange}
                    onLayoutPatch={handleLayoutPatch}
                    onResetDefaults={handleResetDefaults}
                    onFitToOnePage={handleFitToOnePage}
                  />
                )}

                {view === "analysis" && (
                  <AtsScorePanel
                    resume={draft}
                    fitMetrics={overflowReport?.metrics ?? null}
                    pdfReport={pdfReport}
                    onPdfReportChange={setPdfReport}
                    onSwitchToEdit={() => switchView("content")}
                    onSwitchToDesign={() => switchView("design")}
                    onSwitchToPreview={() => switchView("preview")}
                    onApplyAutoFit={handleFitToOnePage}
                  />
                )}

                {view === "suggestions" && (
                  <AiEditsPanel
                    diffItems={draft.diff_items}
                    saved={status === "saved"}
                    saving={status === "saving"}
                    reviewing={reviewing}
                    pageCount={totalPages}
                    overflowMm={
                      overflowReport?.metrics?.overflows || (overflowReport?.metrics?.pageCount ?? 1) >= 2
                        ? Math.max(
                            1,
                            Math.round(
                              (overflowReport?.metrics?.heightMm ?? 297) -
                                (overflowReport?.metrics?.paperSize === "letter" ? 279.4 : 297)
                            )
                          )
                        : null
                    }
                    spacingMode={draft.spacing_mode}
                    onFitToOnePage={handleFitToOnePage}
                    onRunReview={handleRunAiReview}
                    onUpdateDiffs={async (diff_items) => {
                      const changed = diff_items.filter(
                        (item, index) =>
                          item.status !== draft.diff_items[index]?.status ||
                          item.edited_text !== draft.diff_items[index]?.edited_text
                      );
                      change({
                        diff_items,
                        tailored_content: applyDiffDecisionsToContent(
                          draft.tailored_content,
                          changed
                        ),
                      });
                    }}
                  />
                )}
              </section>
            )}
          </div>

          <section
            aria-label="Live resume preview"
            className={`${
              view === "preview"
                ? "flex flex-1 min-h-0 flex-col"
                : "hidden lg:col-span-7 lg:flex lg:h-full lg:min-h-0 lg:flex-col"
            } studio-desk-bg min-w-0 ${
              mobileFullscreen
                ? "rounded-xl border border-border/60 p-1.5"
                : view === "preview"
                  ? "rounded-2xl border border-border/80 p-2 sm:rounded-3xl sm:p-4"
                  : "rounded-3xl border border-border p-3 shadow-sm sm:p-4"
            } dark:border-white/[0.08] print:!block print:!h-auto print:border-0 print:bg-white print:p-0`}
          >
            {/* Compact Single-Row Preview Controls */}
            <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-1.5 px-0.5 sm:mb-3 sm:gap-2 sm:px-1 print:hidden">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="hidden font-display text-sm font-bold text-ink sm:block">
                  Live preview
                </h2>
                <FitStatusBadge
                  metrics={overflowReport?.metrics}
                  optimizing={optimizing}
                  onAutoFit={handleFitToOnePage}
                />

                {totalPages > 1 ? (
                  <div
                    role="group"
                    aria-label="Preview pages"
                    className="inline-flex items-center gap-0.5 rounded-full border border-border bg-surface/90 px-1 py-0.5 text-[11px] font-semibold tabular-nums dark:border-white/[0.1] dark:bg-elevated/90"
                  >
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => jumpToPage(currentPage - 1)}
                      aria-label="Previous page"
                      className="inline-flex h-8 w-8 sm:h-6 sm:w-6 items-center justify-center rounded-full text-ink-muted hover:bg-canvas hover:text-ink disabled:opacity-35"
                    >
                      <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-1 text-ink">
                      {currentPage}/{totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => jumpToPage(currentPage + 1)}
                      aria-label="Next page"
                      className="inline-flex h-8 w-8 sm:h-6 sm:w-6 items-center justify-center rounded-full text-ink-muted hover:bg-canvas hover:text-ink disabled:opacity-35"
                    >
                      <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="flex items-center gap-0.5 rounded-full border border-border bg-surface/90 p-0.5 shadow-2xs dark:border-white/[0.1] dark:bg-elevated/90">
                <button
                  type="button"
                  onClick={() =>
                    setManualZoom((prev) => {
                      const base = prev ?? fitScale;
                      return Math.max(0.4, Math.round((base - 0.1) * 100) / 100);
                    })
                  }
                  aria-label="Zoom out preview"
                  title="Zoom out"
                  className="inline-flex h-9 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-canvas hover:text-ink dark:hover:bg-white/[0.06]"
                >
                  <Minus aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
                <span
                  className="min-w-[2.6rem] text-center text-[11px] font-semibold tabular-nums text-ink"
                  title="Current preview zoom (double-tap document to toggle 100%)"
                >
                  {zoomPct}%
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setManualZoom((prev) => {
                      const base = prev ?? fitScale;
                      return Math.min(2.0, Math.round((base + 0.1) * 100) / 100);
                    })
                  }
                  aria-label="Zoom in preview"
                  title="Zoom in"
                  className="inline-flex h-9 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-canvas hover:text-ink dark:hover:bg-white/[0.06]"
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setManualZoom(null);
                    setFitMode((prev) => (prev === "width" ? "page" : "width"));
                  }}
                  title={
                    fitMode === "width"
                      ? "Switch to Fit whole page"
                      : "Switch to Fit page width"
                  }
                  className="inline-flex h-9 sm:h-7 items-center rounded-full px-2 text-[11px] font-semibold text-ink-muted transition-colors hover:bg-canvas hover:text-ink dark:hover:bg-white/[0.06]"
                >
                  {fitMode === "page" ? "Fit width" : "Fit page"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (mobileFullscreen || view === "preview") {
                      if (mobileFullscreen) {
                        setMobileFullscreen(false);
                      } else if (typeof window !== "undefined" && window.innerWidth < 1024) {
                        setMobileFullscreen(true);
                      } else {
                        switchView("content");
                      }
                    } else if (typeof window !== "undefined" && window.innerWidth < 1024) {
                      setMobileFullscreen(true);
                    } else {
                      switchView("preview");
                    }
                  }}
                  aria-pressed={view === "preview" || mobileFullscreen}
                  aria-label={
                    mobileFullscreen
                      ? "Exit fullscreen preview"
                      : view === "preview"
                        ? "Toggle fullscreen preview"
                        : "Fullscreen preview"
                  }
                  title="Toggle fullscreen preview"
                  className="inline-flex h-9 sm:h-7 items-center gap-1 rounded-full px-2 text-[11px] font-semibold text-ink-muted transition-colors hover:bg-canvas hover:text-ink dark:hover:bg-white/[0.06]"
                >
                  {mobileFullscreen ? (
                    <>
                      <Minimize2 aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>Exit</span>
                    </>
                  ) : view === "preview" ? (
                    <>
                      <Minimize2 aria-hidden="true" className="hidden h-3.5 w-3.5 lg:inline" />
                      <Maximize2 aria-hidden="true" className="h-3.5 w-3.5 lg:hidden" />
                      <span className="hidden lg:inline">Exit</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 aria-hidden="true" className="h-3.5 w-3.5" />
                      <span className="hidden lg:inline">Fullscreen</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div
              ref={previewContainerRef}
              onDoubleClick={handleToggleDoubleTapZoom}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              className={`rb-thin-scroll min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-1 print:!overflow-visible ${
                manualZoom !== null ? "overflow-auto touch-pan-x touch-pan-y" : "overflow-y-auto overflow-x-hidden"
              }`}
            >
              <ResumeRenderer
                key={draft.template_id}
                templateId={draft.template_id}
                spacingMode={draft.spacing_mode}
                content={draft.tailored_content}
                fitMode={fitMode}
                zoomScale={manualZoom}
                onFitScaleChange={setFitScale}
                syncPrintPageRule
                enablePrintRoot
                onOverflowChange={onOverflow}
                onOptimizingChange={onOptimizing}
              />
            </div>
          </section>
        </div>
      </main>

      {/* Mobile & Tablet Fixed Bottom Navigation Bar (< lg), auto-hides for virtual keyboard or fullscreen */}
      {!mobileFullscreen && !keyboardOpen ? (
        <nav
          aria-label="Mobile Studio Navigation"
          className="rb-liquid-glass-dock fixed inset-x-0 bottom-0 z-30 border-t px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden print:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
            {leftTabs.map(({ key, mobileLabel, icon: Icon }) => {
              const active = view === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => switchView(key)}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? "bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "text-ink-muted hover:bg-canvas hover:text-ink dark:hover:bg-white/[0.06]"
                  }`}
                >
                  <span className="relative">
                    <Icon aria-hidden="true" className="h-4 w-4" />
                    {key === "suggestions" && pendingDiffCount > 0 ? (
                      <span
                        aria-hidden="true"
                        className="absolute -top-0.5 -right-1.5 h-2 w-2 rounded-full bg-emerald-500"
                      />
                    ) : null}
                  </span>
                  <span className="leading-tight">{mobileLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      ) : null}

      {mobileFullscreen ? (
        <button
          type="button"
          onClick={() => setMobileFullscreen(false)}
          className="rb-liquid-glass fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 inline-flex min-h-11 -translate-x-1/2 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold text-ink backdrop-blur-md active:scale-[0.97] lg:hidden print:hidden"
        >
          <Minimize2 aria-hidden="true" className="h-3.5 w-3.5" />
          <span>Exit fullscreen</span>
        </button>
      ) : null}

      <dialog
        ref={shareDialog}
        onClose={() => setSharing(false)}
        aria-labelledby="share-resume-title"
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(38rem,calc(100%-2rem))] overflow-y-auto rounded-3xl border border-border bg-elevated p-4 text-ink shadow-2xl backdrop:bg-black/50 sm:p-6 print:hidden"
      >
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-border/80 pb-3">
          <h2 id="share-resume-title" className="font-display text-xl font-bold">
            Share resume
          </h2>
          <button
            type="button"
            aria-label="Close sharing"
            className={smallButton}
            onClick={() => shareDialog.current?.close()}
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        {sharing && <PublicationPanel resume={draft} saved={status === "saved"} />}
      </dialog>

      <dialog
        ref={deleteDialog}
        onClose={() => {
          if (!deleting) setConfirmDelete(false);
        }}
        aria-labelledby="studio-delete-resume-title"
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-3xl border border-border bg-elevated p-6 text-ink shadow-2xl backdrop:bg-black/50 dark:border-white/10 print:hidden"
      >
        <h2 id="studio-delete-resume-title" className="font-display text-lg font-bold">
          Delete resume?
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          <span className="font-medium text-ink">
            {draft.title || "Untitled resume"}
          </span>{" "}
          will be deleted permanently and any public share link will stop working.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={deleting}
            className={smallButton}
            onClick={() => deleteDialog.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void handleDeleteResume()}
            className="inline-flex min-h-9 items-center justify-center rounded-xl bg-red-700 px-3.5 text-xs font-semibold text-white transition hover:bg-red-800 disabled:opacity-50"
          >
            {deleting ? "Deleting…" : "Delete resume"}
          </button>
        </div>
      </dialog>
    </div>
  );
}


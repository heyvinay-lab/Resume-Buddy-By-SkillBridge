"use client";

import {
  Check,
  Copy,
  ExternalLink,
  FilePlus,
  Globe,
  Link2,
  MoreHorizontal,
  Pencil,
  PenLine,
  Printer,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { secondaryClass } from "@/components/home/MarketingChrome";
import { AppShell } from "@/components/layout/AppShell";
import { useOptionalQueryClient } from "@/components/providers/QueryProvider";
import {
  DashboardHeader,
  parseDashboardFilter,
  type DashboardFilter,
  type DashboardSort,
} from "@/components/resumes/DashboardHeader";
import { UnpublishConfirmDialog } from "@/components/resumes/UnpublishConfirmDialog";
import { ResumeThumbnail } from "@/components/resume/ResumeThumbnail";
import { useToast } from "@/components/ui/ToastProvider";
import {
  apiFetch,
  ApiClientError,
  createResume,
  deleteResumeById,
  fetchOnboardingStatus,
  fetchResumeById,
  fetchResumeSummaries,
  patchResumeById,
} from "@/lib/api/client";
import { readOnboardingDismissed, writeOnboardingDismissed } from "@/lib/auth/onboarding-status";
import { markPerf, PERF_MARKS } from "@/lib/perf/user-timing";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  shouldAcceptResumeRevision,
  syncDeletedResumeCache,
  syncResumeRevisionCache,
} from "@/lib/query/cache-sync";
import { queryKeys } from "@/lib/query/query-keys";
import { deleteLocalResumeDraft } from "@/lib/resume/local-drafts";
import { triggerPrintPdfExport } from "@/lib/resume/export-pdf";
import { safeRandomUuid } from "@/lib/uuid";
import {
  resolveDashboardCardScoreDisplay,
  type DashboardCardScoreDisplay,
} from "@/lib/resume/analysis-engine";
import type { PublicationSummary } from "@/lib/resume/publication";
import { resolveEffectiveSpacing } from "@/lib/resume/spacing-preference";
import type { ResumeListItem, TailoredResume } from "@/types/resume";

const ManageSharingDialog = dynamic(
  () =>
    import("@/components/resumes/ManageSharingDialog").then(
      (mod) => mod.ManageSharingDialog
    ),
  { ssr: false }
);

const LazyPrintRenderer = dynamic(
  () =>
    import("@/components/templates/ResumeRenderer").then(
      (mod) => mod.ResumeRenderer
    ),
  { ssr: false }
);

function buildPreviewSnippetFromFull(
  resume: TailoredResume
): NonNullable<ResumeListItem["preview_snippet"]> {
  const tc = resume.tailored_content;
  const contactLine = [tc.contact.location, tc.contact.email]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(" · ");
  const exp = tc.experience[0];
  const proj = tc.projects[0];
  return {
    full_name: tc.contact.full_name?.trim() || "Untitled Resume",
    contact_line: contactLine,
    summary: tc.summary?.trim() ? tc.summary.trim().slice(0, 140) : null,
    primary_role: exp
      ? [exp.title, exp.subtitle].filter(Boolean).join(" — ")
      : proj?.title ?? null,
    primary_bullet: exp?.bullets?.[0]?.slice(0, 120) ?? null,
    skill_tags: (tc.skills[0]?.tags ?? []).slice(0, 5),
    accent_color: tc.layout?.accent_color || "#7f13ec",
  };
}

function toResumeListItem(resume: TailoredResume): ResumeListItem {
  return {
    id: resume.id,
    user_id: resume.user_id,
    title: resume.title,
    kind: resume.kind,
    revision: resume.revision,
    job_title: resume.job_title,
    published: resume.published,
    publication_mode: resume.publication_mode,
    published_updated_at: resume.published_updated_at,
    template_id: resume.template_id,
    spacing_mode: resume.spacing_mode,
    ats_score_after: resume.ats_score_after,
    analysis_snapshot: resume.tailored_content?.analysis_snapshot ?? null,
    created_at: resume.created_at,
    updated_at: resume.updated_at,
    preview_snippet: buildPreviewSnippetFromFull(resume),
    tailored_content: resume.tailored_content,
  };
}

function LazyResumePreview({
  index,
  resume,
}: {
  index: number;
  resume: ResumeListItem;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(
    () => index < 6 || typeof IntersectionObserver === "undefined"
  );

  useEffect(() => {
    if (visible) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={hostRef}
      className="w-full overflow-hidden rounded-t-lg"
    >
      {visible ? (
        <ResumeThumbnail
          templateId={resume.template_id}
          spacingMode={resume.spacing_mode}
          preview={resume.preview_snippet}
          content={resume.tailored_content}
          className="w-full rounded-b-none border-b-0"
        />
      ) : (
        <div className="aspect-[210/297] w-full rounded-lg rounded-b-none border border-b-0 border-border/70 bg-white dark:border-white/10" />
      )}
    </div>
  );
}

export type { DashboardSort };

const cardButtonBase =
  "inline-flex min-h-11 sm:h-8 sm:min-h-0 items-center justify-center gap-1.5 rounded-[10px] sm:rounded-lg px-3 sm:px-2.5 text-xs font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45";
const cardActionOutline = `${cardButtonBase} border border-border bg-surface text-ink hover:border-accent/40 hover:bg-canvas dark:border-white/[0.1] dark:hover:border-emerald-400/45 dark:hover:bg-white/[0.05]`;
const ctaSoftPrimary =
  "inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-1.5 rounded-xl border border-accent/30 bg-accent-soft px-3.5 text-xs font-semibold text-accent transition-colors duration-150 hover:bg-emerald-100/75 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/24";
const ctaOutlineButton =
  "inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors duration-150 hover:border-accent/40 hover:bg-canvas dark:border-white/[0.1] dark:hover:border-emerald-400/45 dark:hover:bg-white/[0.05]";
const menuItem =
  "flex min-h-11 sm:min-h-9 w-full items-center gap-2 rounded-lg px-3 text-left text-xs font-semibold text-ink transition-colors duration-150 hover:bg-canvas dark:hover:bg-white/[0.06] disabled:opacity-50";

export function formatRelativeEditedTime(
  isoDate: string,
  nowMs = Date.now()
): string {
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return "Edited recently";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return "Edited just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Edited ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Edited ${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `Edited ${diffDays}d ago`;
  return `Edited ${new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })}`;
}

export function resolveResumeAtsScore(resume: TailoredResume | ResumeListItem): number | null {
  return resolveDashboardCardScoreDisplay(resume).sortScore;
}

export function sortDashboardResumes<T extends TailoredResume | ResumeListItem>(
  items: T[],
  sortBy: DashboardSort,
  atsScores: Map<string, number | null>
): T[] {
  const next = [...items];
  next.sort((a, b) => {
    if (sortBy === "created") {
      const cb = Date.parse(b.created_at) || Date.parse(b.updated_at) || 0;
      const ca = Date.parse(a.created_at) || Date.parse(a.updated_at) || 0;
      if (cb !== ca) return cb - ca;
      return (Date.parse(b.updated_at) || 0) - (Date.parse(a.updated_at) || 0);
    }
    if (sortBy === "ats") {
      const sa = atsScores.get(a.id) ?? -1;
      const sb = atsScores.get(b.id) ?? -1;
      if (sb !== sa) return sb - sa;
      return Date.parse(b.updated_at) - Date.parse(a.updated_at);
    }
    if (sortBy === "title") {
      return a.title.localeCompare(b.title);
    }
    const tb = Date.parse(b.updated_at) || 0;
    const ta = Date.parse(a.updated_at) || 0;
    if (tb !== ta) return tb - ta;
    return Number(b.kind === "base") - Number(a.kind === "base");
  });
  return next;
}

export function ResumeCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs dark:border-white/[0.08]"
    >
      <div className="studio-desk-bg relative h-[250px] overflow-hidden border-b border-border/80 px-3.5 pt-3.5 dark:border-white/[0.08]">
        <div className="h-full w-full overflow-hidden rounded-t-lg border border-border/70 border-b-0 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#191922]">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-3 dark:border-white/[0.08]">
            <div className="space-y-1.5">
              <div className="h-3.5 w-32 motion-safe:animate-pulse rounded bg-slate-200 dark:bg-white/[0.12]" />
              <div className="h-2 w-44 motion-safe:animate-pulse rounded bg-slate-100 dark:bg-white/[0.08]" />
            </div>
            <div className="h-8 w-8 shrink-0 motion-safe:animate-pulse rounded bg-slate-100 dark:bg-white/[0.08]" />
          </div>
          <div className="mt-3 grid grid-cols-[minmax(0,64fr)_minmax(0,36fr)] gap-3">
            <div className="space-y-2.5">
              <div className="h-2 w-20 motion-safe:animate-pulse rounded bg-slate-200 dark:bg-white/[0.11]" />
              <div className="space-y-1.5">
                <div className="h-2 w-full motion-safe:animate-pulse rounded bg-slate-100 dark:bg-white/[0.07]" />
                <div className="h-2 w-5/6 motion-safe:animate-pulse rounded bg-slate-100 dark:bg-white/[0.07]" />
                <div className="h-2 w-2/3 motion-safe:animate-pulse rounded bg-slate-100 dark:bg-white/[0.07]" />
              </div>
              <div className="pt-1">
                <div className="h-2 w-16 motion-safe:animate-pulse rounded bg-slate-200 dark:bg-white/[0.11]" />
                <div className="mt-1.5 space-y-1.5">
                  <div className="h-2 w-full motion-safe:animate-pulse rounded bg-slate-100 dark:bg-white/[0.07]" />
                  <div className="h-2 w-4/5 motion-safe:animate-pulse rounded bg-slate-100 dark:bg-white/[0.07]" />
                </div>
              </div>
            </div>
            <div className="space-y-2.5 border-l border-slate-200/70 pl-3 dark:border-white/[0.08]">
              <div className="h-2 w-16 motion-safe:animate-pulse rounded bg-slate-200 dark:bg-white/[0.11]" />
              <div className="flex flex-wrap gap-1">
                <div className="h-3.5 w-10 motion-safe:animate-pulse rounded bg-slate-100 dark:bg-white/[0.08]" />
                <div className="h-3.5 w-12 motion-safe:animate-pulse rounded bg-slate-100 dark:bg-white/[0.08]" />
                <div className="h-3.5 w-9 motion-safe:animate-pulse rounded bg-slate-100 dark:bg-white/[0.08]" />
              </div>
              <div className="h-2 w-14 motion-safe:animate-pulse rounded bg-slate-200 dark:bg-white/[0.11]" />
              <div className="h-2 w-full motion-safe:animate-pulse rounded bg-slate-100 dark:bg-white/[0.07]" />
            </div>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white via-white/75 to-transparent dark:from-[#14141B] dark:via-[#14141B]/75 dark:to-transparent" />
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="space-y-1.5">
          <div className="h-4 w-3/4 motion-safe:animate-pulse rounded-md bg-border/70 dark:bg-white/[0.1]" />
          <div className="h-3 w-1/2 motion-safe:animate-pulse rounded-md bg-border/45 dark:bg-white/[0.07]" />
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-5 w-14 motion-safe:animate-pulse rounded-full bg-border/55 dark:bg-white/[0.08]" />
          <div className="h-5 w-20 motion-safe:animate-pulse rounded-full bg-border/45 dark:bg-white/[0.06]" />
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/80 pt-2.5 dark:border-white/[0.08]">
          <div className="h-3 w-20 motion-safe:animate-pulse rounded bg-border/50 dark:bg-white/[0.07]" />
          <div className="flex items-center gap-1.5">
            <div className="h-8 w-14 motion-safe:animate-pulse rounded-lg bg-border/55 dark:bg-white/[0.08]" />
            <div className="h-8 w-8 motion-safe:animate-pulse rounded-lg bg-border/50 dark:bg-white/[0.07]" />
            <div className="h-8 w-8 motion-safe:animate-pulse rounded-lg bg-border/50 dark:bg-white/[0.07]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ResumeDashboard({
  initialFilter = "all",
}: {
  initialFilter?: DashboardFilter;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useOptionalQueryClient();
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<DashboardSort>("updated");
  const [filter, setFilter] = useState<DashboardFilter>(initialFilter);
  const [prevInitialFilter, setPrevInitialFilter] = useState<DashboardFilter>(initialFilter);
  if (prevInitialFilter !== initialFilter) {
    setPrevInitialFilter(initialFilter);
    setFilter(initialFilter);
  }
  const [removed, setRemoved] = useState<ResumeListItem | null>(null);
  const [renaming, setRenaming] = useState<ResumeListItem | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [sharingResume, setSharingResume] = useState<ResumeListItem | null>(null);
  const [unpublishTarget, setUnpublishTarget] = useState<ResumeListItem | null>(null);
  const [unpublishError, setUnpublishError] = useState<string | null>(null);
  const [manualCopyLink, setManualCopyLink] = useState<{ title: string; url: string; reason: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [unpublishBusy, setUnpublishBusy] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const profileRequest = useRef<string | null>(null);
  const [print, setPrint] = useState<TailoredResume | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const bulkDeleteDialogRef = useRef<HTMLDivElement>(null);
  const renameDialog = useRef<HTMLDialogElement>(null);
  const manualCopyDialogRef = useRef<HTMLDivElement>(null);
  const hoverPrefetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const uid = user?.uid;

  const cancelResumePrefetch = useCallback(() => {
    if (hoverPrefetchTimerRef.current) {
      clearTimeout(hoverPrefetchTimerRef.current);
      hoverPrefetchTimerRef.current = null;
    }
  }, []);

  const scheduleResumePrefetch = useCallback(
    (resumeId: string) => {
      cancelResumePrefetch();
      if (!uid || !queryClient) return;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resumeId)) {
        return;
      }
      if (typeof navigator !== "undefined") {
        const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
        if (nav.connection?.saveData) return;
      }
      const cacheKey = queryKeys.resume(uid, resumeId);
      if (queryClient.getQueryData(cacheKey)) return;

      hoverPrefetchTimerRef.current = setTimeout(() => {
        hoverPrefetchTimerRef.current = null;
        void queryClient.prefetchQuery({
          queryKey: cacheKey,
          queryFn: ({ signal }) => fetchResumeById(resumeId, undefined, signal),
          staleTime: 60_000,
        });
      }, 120);
    },
    [cancelResumePrefetch, queryClient, uid]
  );

  useEffect(() => cancelResumePrefetch, [cancelResumePrefetch]);

  useDialogA11y({
    open: Boolean(manualCopyLink),
    onClose: () => setManualCopyLink(null),
    containerRef: manualCopyDialogRef,
  });

  useDialogA11y({
    open: bulkDeleteOpen,
    onClose: () => {
      if (!bulkBusy) setBulkDeleteOpen(false);
    },
    containerRef: bulkDeleteDialogRef,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncFilterFromLocation = () => {
      const params = new URLSearchParams(window.location.search);
      setFilter(parseDashboardFilter(params.get("filter")));
    };
    window.addEventListener("popstate", syncFilterFromLocation);
    return () => window.removeEventListener("popstate", syncFilterFromLocation);
  }, []);

  const selectFilter = useCallback((nextFilter: DashboardFilter) => {
    setFilter(nextFilter);
    if (typeof window === "undefined") return;
    const targetUrl =
      nextFilter === "all" ? "/dashboard" : `/dashboard?filter=${nextFilter}`;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl !== targetUrl) {
      window.history.pushState({ dashboardFilter: nextFilter }, "", targetUrl);
    }
  }, []);

  const controlsStorageKey = uid ? `rb_dashboard_controls_v1:${uid}` : null;
  const [hydratedControlsUid, setHydratedControlsUid] = useState<string | null>(null);

  if (uid && uid !== hydratedControlsUid && typeof window !== "undefined") {
    setHydratedControlsUid(uid);
    try {
      const raw = window.sessionStorage.getItem(`rb_dashboard_controls_v1:${uid}`);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          sortBy?: DashboardSort;
          query?: string;
          filter?: DashboardFilter;
        };
        if (
          parsed.sortBy === "updated" ||
          parsed.sortBy === "created" ||
          parsed.sortBy === "ats" ||
          parsed.sortBy === "title"
        ) {
          setSortBy(parsed.sortBy);
        }
        if (typeof parsed.query === "string") {
          setQuery(parsed.query);
        }
        const urlHasFilter = new URLSearchParams(window.location.search).has("filter");
        if (
          !urlHasFilter &&
          (parsed.filter === "all" ||
            parsed.filter === "base" ||
            parsed.filter === "tailored" ||
            parsed.filter === "published")
        ) {
          setFilter(parsed.filter);
        }
      }
    } catch {
      // Ignore malformed sessionStorage state
    }
  }

  useEffect(() => {
    if (!controlsStorageKey || typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        controlsStorageKey,
        JSON.stringify({ filter, sortBy, query })
      );
    } catch {
      // Ignore storage quota / disabled storage
    }
  }, [controlsStorageKey, filter, sortBy, query]);

  const resetAllFilters = useCallback(() => {
    selectFilter("all");
    setSortBy("updated");
    setQuery("");
  }, [selectFilter]);

  const debouncedQuery = useDebouncedValue(query, 220);
  const effectiveQuery = query.trim() ? debouncedQuery : "";

  const resumesQuery = useQuery({
    queryKey: uid ? queryKeys.resumes(uid) : ["user", "__none__", "resumes"],
    queryFn: ({ signal }) => fetchResumeSummaries(undefined, signal),
    enabled: Boolean(uid),
    staleTime: 2 * 60_000,
  });

  useEffect(() => {
    markPerf(PERF_MARKS.dashboardMounted, { once: true });
  }, []);

  useEffect(() => {
    if (uid) {
      markPerf(PERF_MARKS.resumeQueryEnabled, { once: true });
    }
  }, [uid]);

  useEffect(() => {
    if (resumesQuery.data && uid) {
      markPerf(PERF_MARKS.resumeCardsRendered, { once: true });
      markPerf(PERF_MARKS.dashboardInteractive, { once: true });
    }
  }, [resumesQuery.data, uid]);

  const resumes = useMemo(
    () =>
      resumesQuery.data
        ? resumesQuery.data.resumes
            .filter((item) => item.user_id === uid)
            .map(resolveEffectiveSpacing)
        : null,
    [resumesQuery.data, uid]
  );

  const shouldCheckOnboarding = Boolean(
    uid &&
      filter === "all" &&
      resumes &&
      resumes.length === 0 &&
      !readOnboardingDismissed(uid)
  );

  const onboardingQuery = useQuery({
    queryKey: uid ? queryKeys.onboarding(uid) : ["user", "__none__", "onboarding"],
    queryFn: ({ signal }) => fetchOnboardingStatus(undefined, signal),
    enabled: shouldCheckOnboarding,
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (!uid || !onboardingQuery.data) return;
    if (onboardingQuery.data.dismissed) {
      writeOnboardingDismissed(uid, true);
    } else if (onboardingQuery.data.needs_onboarding) {
      router.replace("/onboarding");
    }
  }, [uid, onboardingQuery.data, router]);

  const checkingOnboarding =
    shouldCheckOnboarding &&
    (onboardingQuery.isPending || Boolean(onboardingQuery.data?.needs_onboarding));
  const error =
    resumesQuery.error instanceof Error ? resumesQuery.error.message : "";
  const isAuthError =
    resumesQuery.error instanceof ApiClientError &&
    resumesQuery.error.status === 401;

  const updateResumesCache = useCallback(
    (updater: (current: ResumeListItem[]) => ResumeListItem[]) => {
      if (!uid || !queryClient) return;
      queryClient.setQueryData<{ status: string; resumes: ResumeListItem[] }>(
        queryKeys.resumes(uid),
        (prev) => ({
          status: prev?.status ?? "ok",
          resumes: updater(prev?.resumes ?? []),
        })
      );
    },
    [uid, queryClient]
  );

  useEffect(() => {
    const reset = () => setPrint(null);
    window.addEventListener("afterprint", reset);
    return () => window.removeEventListener("afterprint", reset);
  }, []);

  useEffect(() => {
    if (removed && !dialog.current?.open) dialog.current?.showModal();
  }, [removed]);

  useEffect(() => {
    if (renaming && !renameDialog.current?.open) renameDialog.current?.showModal();
  }, [renaming]);

  const saveRename = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!renaming || busy) return;
    const target = renaming;
    const nextTitle = renameDraft.trim();
    if (!nextTitle) return;
    const prevTitle = target.title;
    const baseRevision = target.revision ?? 0;

    // Optimistic rename: update list cache immediately & close modal without blocking UI
    renameDialog.current?.close();
    setRenaming(null);
    updateResumesCache((current) =>
      current.map((item) =>
        item.id === target.id && (item.revision ?? 0) === baseRevision
          ? { ...item, title: nextTitle, updated_at: new Date().toISOString() }
          : item
      )
    );

    try {
      const updated = await patchResumeById(target.id, {
        title: nextTitle,
        revision: baseRevision,
      });
      const resolved = resolveEffectiveSpacing(updated.resume);
      const listItem = toResumeListItem(resolved);
      updateResumesCache((current) =>
        current.map((item) =>
          item.id === listItem.id && shouldAcceptResumeRevision(item, listItem)
            ? listItem
            : item
        )
      );
      syncResumeRevisionCache(queryClient, uid, resolved);
      showToast({ type: "success", message: "Resume renamed." });
    } catch (err) {
      // Revert optimistic rename only if no newer confirmed revision arrived
      updateResumesCache((current) =>
        current.map((item) =>
          item.id === target.id && (item.revision ?? 0) <= baseRevision
            ? { ...item, title: prevTitle, updated_at: target.updated_at }
            : item
        )
      );
      showToast({
        type: "error",
        message: err instanceof Error ? err.message : "Could not rename resume. Reverted previous title.",
      });
    }
  };

  const copy = async (resume: ResumeListItem) => {
    setBusy(true);
    try {
      const result = await createResume({ kind: "duplicate", request_id: safeRandomUuid(), resume_id: resume.id });
      const resolved = resolveEffectiveSpacing(result.resume);
      updateResumesCache((current) => {
        const listItem = toResumeListItem(resolved);
        const existing = current.find((item) => item.id === resolved.id);
        if (existing) {
          return shouldAcceptResumeRevision(existing, listItem)
            ? current.map((item) => (item.id === resolved.id ? listItem : item))
            : current;
        }
        return [listItem, ...current];
      });
      syncResumeRevisionCache(queryClient, uid, resolved, { insertIfMissing: true });
      showToast({ type: "success", message: "Resume duplicated." });
    } catch (err) {
      showToast({ type: "error", message: err instanceof Error ? err.message : "Could not duplicate resume." });
    } finally {
      setBusy(false);
    }
  };

  const createFromProfile = async () => {
    setBusy(true);
    profileRequest.current ??= safeRandomUuid();
    try {
      const result = await createResume({ kind: "profile", request_id: profileRequest.current });
      profileRequest.current = null;
      const resolved = resolveEffectiveSpacing(result.resume);
      updateResumesCache((current) => {
        const listItem = toResumeListItem(resolved);
        const existing = current.find((item) => item.id === resolved.id);
        if (existing && !shouldAcceptResumeRevision(existing, listItem)) {
          return current;
        }
        return [
          listItem,
          ...current.filter((item) => item.id !== resolved.id),
        ];
      });
      syncResumeRevisionCache(queryClient, uid, resolved, { insertIfMissing: true });
      showToast({ type: "success", message: "Resume created from your career profile." });
    } catch (err) {
      showToast({ type: "error", message: err instanceof Error ? err.message : "Could not create a resume from your profile." });
    } finally {
      setBusy(false);
    }
  };

  const applyPublicationState = useCallback(
    (resumeId: string, next: PublicationSummary | null) => {
      const isPublished = Boolean(next?.published);
      const updatedAt = isPublished ? new Date().toISOString() : null;
      if (uid && queryClient) {
        queryClient.setQueryData(queryKeys.publishedLinks(uid, resumeId), {
          publication: next,
        });
      }
      updateResumesCache((current) =>
        current.map((item) =>
          item.id === resumeId
            ? {
                ...item,
                published: isPublished,
                publication_mode: isPublished ? next?.settings.mode ?? "fixed" : null,
                published_updated_at: updatedAt,
              }
            : item
        )
      );
      setSharingResume((current) =>
        current && current.id === resumeId
          ? {
              ...current,
              published: isPublished,
              publication_mode: isPublished ? next?.settings.mode ?? "fixed" : null,
              published_updated_at: updatedAt,
            }
          : current
      );
    },
    [uid, queryClient, updateResumesCache]
  );

  const loadPublicationSummary = useCallback(
    async (resumeId: string): Promise<PublicationSummary | null> => {
      const endpoint = `/api/resumes/${encodeURIComponent(resumeId)}/publication`;
      if (uid && queryClient) {
        const result = await queryClient.fetchQuery({
          queryKey: queryKeys.publishedLinks(uid, resumeId),
          queryFn: ({ signal }) =>
            apiFetch<{ publication: PublicationSummary | null }>(endpoint, { signal }),
          staleTime: 30_000,
        });
        return result.publication;
      }
      const result = await apiFetch<{ publication: PublicationSummary | null }>(endpoint);
      return result.publication;
    },
    [uid, queryClient]
  );

  const handleCopyPublicLink = useCallback(
    async (resume: ResumeListItem) => {
      try {
        const pub = await loadPublicationSummary(resume.id);
        if (!pub?.published || !pub.slug) {
          applyPublicationState(resume.id, pub);
          showToast({ type: "info", message: "This resume is not currently published." });
          return;
        }
        const url = new URL(`/r/${pub.slug}`, window.location.origin).href;
        try {
          await navigator.clipboard.writeText(url);
          showToast({ type: "success", message: "Link copied" });
        } catch {
          setManualCopyLink({
            title: resume.title,
            url,
            reason: "Could not copy the link. You can copy it manually.",
          });
        }
      } catch (err) {
        showToast({
          type: "error",
          message: err instanceof Error ? err.message : "Could not load public link.",
        });
      }
    },
    [applyPublicationState, loadPublicationSummary, showToast]
  );

  const handleOpenPublishedResume = useCallback(
    async (resume: ResumeListItem) => {
      const preOpened = window.open("", "_blank");
      if (preOpened) {
        preOpened.opener = null;
      }
      try {
        const pub = await loadPublicationSummary(resume.id);
        if (!pub?.published || !pub.slug) {
          preOpened?.close();
          applyPublicationState(resume.id, pub);
          showToast({ type: "info", message: "This resume is no longer published." });
          return;
        }
        const url = new URL(`/r/${pub.slug}`, window.location.origin).href;
        if (preOpened && !preOpened.closed) {
          preOpened.location.href = url;
        } else {
          setManualCopyLink({
            title: resume.title,
            url,
            reason: "Popup blocked by browser. Open or copy your public link below.",
          });
        }
      } catch (err) {
        preOpened?.close();
        showToast({
          type: "error",
          message: err instanceof Error ? err.message : "Could not open published resume.",
        });
      }
    },
    [applyPublicationState, loadPublicationSummary, showToast]
  );

  const confirmUnpublish = useCallback(async () => {
    if (!unpublishTarget || unpublishBusy) return;
    setUnpublishBusy(true);
    setUnpublishError(null);
    try {
      const result = await apiFetch<{ publication: PublicationSummary | null }>(
        `/api/resumes/${encodeURIComponent(unpublishTarget.id)}/publication`,
        {
          method: "PUT",
          body: JSON.stringify({ action: "unpublish" }),
        }
      );
      applyPublicationState(unpublishTarget.id, result.publication);
      setUnpublishTarget(null);
      showToast({ type: "success", message: "Resume unpublished." });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not unpublish resume. Please retry.";
      setUnpublishError(message);
    } finally {
      setUnpublishBusy(false);
    }
  }, [unpublishTarget, unpublishBusy, applyPublicationState, showToast]);

  const deleteSaved = async () => {
    if (!removed) return;
    setBusy(true);
    try {
      await deleteResumeById(removed.id);
      syncDeletedResumeCache(queryClient, uid, removed.id);
      if (uid) {
        await deleteLocalResumeDraft(uid, removed.id).catch(() => undefined);
      }
      dialog.current?.close();
      showToast({ type: "success", message: "Resume deleted." });
    } catch (err) {
      showToast({ type: "error", message: err instanceof Error ? err.message : "Could not delete resume." });
    } finally {
      setBusy(false);
    }
  };

  const handlePrintCard = useCallback(
    async (resume: ResumeListItem) => {
      try {
        let target: TailoredResume;
        if (resume.tailored_content) {
          target = {
            ...resume,
            tailored_content: resume.tailored_content,
            diff_items: [],
            ats_score_before: null,
            missing_skills: [],
          };
        } else if (uid && queryClient) {
          const full = await queryClient.fetchQuery({
            queryKey: queryKeys.resume(uid, resume.id),
            queryFn: ({ signal }) => fetchResumeById(resume.id, undefined, signal),
            staleTime: 60_000,
          });
          target = resolveEffectiveSpacing(full.resume);
        } else {
          const full = await fetchResumeById(resume.id);
          target = resolveEffectiveSpacing(full.resume);
        }
        setPrint(target);
        await triggerPrintPdfExport({
          content: target.tailored_content,
          resumeTitle: target.title,
          kind: target.kind,
          beforePrint: async () => {
            for (let attempt = 0; attempt < 60; attempt += 1) {
              const readyNode = document.querySelector<HTMLElement>(
                '[data-rb-dashboard-print="true"] [data-rb-renderer="true"][data-rb-ready="true"]'
              );
              if (readyNode) {
                await new Promise<void>((resolve) =>
                  window.requestAnimationFrame(() =>
                    window.requestAnimationFrame(() => resolve())
                  )
                );
                return;
              }
              await new Promise<void>((resolve) => window.setTimeout(resolve, 40));
            }
          },
          onStatusChange: (nextStatus, msg) => {
            if (nextStatus === "error" && msg) {
              showToast({ type: "error", message: msg });
            }
          },
        });
      } catch (err) {
        showToast({
          type: "error",
          message: err instanceof Error ? err.message : "Could not load resume for PDF print.",
        });
      }
    },
    [uid, queryClient, showToast]
  );

  const owned = useMemo(
    () => resumes?.filter((resume) => resume.user_id === uid),
    [resumes, uid]
  );
  const baseList = owned?.filter((resume) => resume.kind === "base");
  const tailoredList = owned?.filter((resume) => resume.kind === "tailored");
  const published = owned?.filter((resume) => resume.published);
  const isLoading = (!owned || checkingOnboarding) && !error;

  const ownedIdSet = useMemo(
    () => new Set((owned ?? []).map((item) => item.id)),
    [owned]
  );
  const activeSelectedIds = useMemo(
    () => (selectionMode ? selectedIds.filter((id) => ownedIdSet.has(id)) : []),
    [selectionMode, selectedIds, ownedIdSet]
  );
  const activeSelectedSet = useMemo(
    () => new Set(activeSelectedIds),
    [activeSelectedIds]
  );
  const selectedBulkResumes = useMemo(
    () => (owned ?? []).filter((item) => activeSelectedSet.has(item.id)),
    [owned, activeSelectedSet]
  );

  const toggleSelectResume = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const exitSelectionMode = useCallback(() => {
    if (bulkBusy) return;
    setSelectionMode(false);
    setSelectedIds([]);
    setBulkDeleteOpen(false);
  }, [bulkBusy]);

  useEffect(() => {
    if (!selectionMode || bulkDeleteOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        exitSelectionMode();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectionMode, bulkDeleteOpen, exitSelectionMode]);

  const bulkDuplicateSelected = async () => {
    if (selectedBulkResumes.length === 0 || bulkBusy) return;
    const targets = selectedBulkResumes.slice(0, 10);
    setBulkBusy(true);
    let createdCount = 0;
    let failedCount = 0;

    for (const target of targets) {
      try {
        const result = await createResume({
          kind: "duplicate",
          request_id: safeRandomUuid(),
          resume_id: target.id,
        });
        const resolved = resolveEffectiveSpacing(result.resume);
        updateResumesCache((current) => {
          const listItem = toResumeListItem(resolved);
          const existing = current.find((item) => item.id === resolved.id);
          if (existing) {
            return shouldAcceptResumeRevision(existing, listItem)
              ? current.map((item) => (item.id === resolved.id ? listItem : item))
              : current;
          }
          return [listItem, ...current];
        });
        syncResumeRevisionCache(queryClient, uid, resolved, { insertIfMissing: true });
        createdCount += 1;
      } catch {
        failedCount += 1;
      }
    }

    setBulkBusy(false);
    if (createdCount > 0 && failedCount === 0) {
      showToast({
        type: "success",
        message: `Duplicated ${createdCount} ${createdCount === 1 ? "resume" : "resumes"}.`,
      });
      setSelectionMode(false);
      setSelectedIds([]);
    } else if (createdCount > 0) {
      showToast({
        type: "error",
        message: `Duplicated ${createdCount} of ${targets.length} resumes. ${failedCount} failed.`,
      });
    } else {
      showToast({
        type: "error",
        message: "Could not duplicate selected resumes.",
      });
    }
  };

  const confirmBulkDelete = async () => {
    const targets = selectedBulkResumes;
    if (targets.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    const succeededIds: string[] = [];
    const failedIds: string[] = [];

    const batchSize = 3;
    for (let i = 0; i < targets.length; i += batchSize) {
      const chunk = targets.slice(i, i + batchSize);
      const results = await Promise.allSettled(
        chunk.map(async (target) => {
          await deleteResumeById(target.id);
          return target.id;
        })
      );
      results.forEach((res, idx) => {
        const target = chunk[idx];
        if (res.status === "fulfilled") {
          succeededIds.push(res.value);
        } else {
          failedIds.push(target.id);
        }
      });
    }

    for (const deletedId of succeededIds) {
      syncDeletedResumeCache(queryClient, uid, deletedId);
      if (uid) {
        await deleteLocalResumeDraft(uid, deletedId).catch(() => undefined);
      }
    }

    setBulkBusy(false);
    setBulkDeleteOpen(false);
    setSelectedIds(failedIds);

    if (failedIds.length === 0) {
      setSelectionMode(false);
      showToast({
        type: "success",
        message: `Deleted ${succeededIds.length} ${succeededIds.length === 1 ? "resume" : "resumes"}.`,
      });
    } else if (succeededIds.length > 0) {
      showToast({
        type: "error",
        message: `Deleted ${succeededIds.length} of ${targets.length} resumes. ${failedIds.length} failed and remained selected.`,
      });
    } else {
      showToast({
        type: "error",
        message: "Could not delete selected resumes. Nothing was removed.",
      });
    }
  };

  const cardMetrics = useMemo(() => {
    const map = new Map<string, DashboardCardScoreDisplay>();
    for (const item of owned ?? []) {
      map.set(item.id, resolveDashboardCardScoreDisplay(item));
    }
    return map;
  }, [owned]);

  const atsScores = useMemo(() => {
    const map = new Map<string, number | null>();
    for (const [id, metrics] of cardMetrics.entries()) {
      map.set(id, metrics.sortScore);
    }
    return map;
  }, [cardMetrics]);

  const selected =
    filter === "published"
      ? published
      : filter === "base"
        ? baseList
        : filter === "tailored"
          ? tailoredList
          : owned;

  const displayed = useMemo(() => {
    if (!selected) return undefined;
    const q = effectiveQuery.trim().toLowerCase();
    const filtered = q
      ? selected.filter(
          (resume) =>
            resume.title.toLowerCase().includes(q) ||
            Boolean(resume.job_title?.toLowerCase().includes(q))
        )
      : selected;
    return sortDashboardResumes(filtered, sortBy, atsScores);
  }, [selected, effectiveQuery, sortBy, atsScores]);

  const filterTabs: Array<{ key: DashboardFilter; label: string; count?: number }> = [
    { key: "all", label: "All", count: owned?.length },
    { key: "base", label: "Base", count: baseList?.length },
    { key: "tailored", label: "Tailored", count: tailoredList?.length },
    { key: "published", label: "Published", count: published?.length },
  ];

  return (
    <AppShell
      title="My Resumes"
      subtitle=""
      hidePageHeader
    >
      <div className="space-y-5 print:hidden">
        <DashboardHeader
          displayName={user?.displayName}
          filter={filter}
          filterTabs={filterTabs}
          onSelectFilter={selectFilter}
          query={query}
          onQueryChange={setQuery}
          sortBy={sortBy}
          onSortChange={setSortBy}
          onResetFilters={resetAllFilters}
          selectionMode={selectionMode}
          canSelectResumes={!isLoading && Boolean(displayed?.length) && (owned?.length ?? 0) >= 2}
          onToggleSelectionMode={() =>
            selectionMode ? exitSelectionMode() : setSelectionMode(true)
          }
          isLoading={isLoading}
        />

        {error && !resumes?.length && !isLoading && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-surface p-6 shadow-sm dark:border-red-500/30 dark:bg-surface"
          >
            <h2 className="font-display text-lg font-bold text-ink">
              {isAuthError
                ? "Your session expired"
                : typeof navigator !== "undefined" && navigator.onLine === false
                  ? "You appear to be offline"
                  : "We couldn't load your resumes"}
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-ink-muted">{error}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {isAuthError ? (
                <Link href="/sign-in?redirect=/dashboard" className={ctaSoftPrimary}>
                  Sign in again
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => void resumesQuery.refetch()}
                  className={ctaSoftPrimary}
                >
                  <RefreshCw aria-hidden="true" className="size-3.5" />
                  <span>Try again</span>
                </button>
              )}
              <Link href="/profile" className={ctaOutlineButton}>
                Career Profile
              </Link>
            </div>
          </div>
        )}

        {error && Boolean(resumes?.length) && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-ink dark:border-amber-400/30 dark:bg-amber-400/10"
          >
            <span className="font-medium">
              Showing cached resumes — couldn&apos;t refresh latest changes. ({error})
            </span>
            {isAuthError ? (
              <Link href="/sign-in?redirect=/dashboard" className={ctaOutlineButton}>
                Sign in again
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void resumesQuery.refetch()}
                className={ctaOutlineButton}
              >
                <RefreshCw aria-hidden="true" className="size-3.5" />
                <span>Try again</span>
              </button>
            )}
          </div>
        )}

        {isLoading && (
          <div className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {[1, 2, 3].map((index) => (
              <ResumeCardSkeleton key={index} />
            ))}
          </div>
        )}

        {!isLoading && filter === "published" && selected?.length === 0 && (
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm dark:border-white/[0.08]">
            <Globe className="size-5 text-accent dark:text-emerald-300" aria-hidden="true" />
            <h2 className="mt-3 font-display text-lg font-bold text-ink">No published resumes yet</h2>
            <p className="mt-1 mb-4 max-w-md text-sm text-ink-muted">
              Publish a resume to share it with recruiters using a link.
            </p>
            <button
              type="button"
              onClick={() => selectFilter("all")}
              className={ctaSoftPrimary}
            >
              View my resumes
            </button>
          </div>
        )}

        {!isLoading && filter === "base" && selected?.length === 0 && (
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm dark:border-white/[0.08]">
            <FilePlus className="size-5 text-accent dark:text-emerald-300" aria-hidden="true" />
            <h2 className="mt-3 font-display text-lg font-bold">No base resumes yet</h2>
            <p className="mt-1 mb-4 max-w-md text-sm text-ink-muted">
              Create your base resume from your permanent Career Profile or start a blank draft.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={busy} onClick={createFromProfile} className={ctaSoftPrimary}>
                Use Career Profile
              </button>
              <Link className={ctaOutlineButton} href="/create">New Resume</Link>
            </div>
          </div>
        )}

        {!isLoading && filter === "tailored" && selected?.length === 0 && (
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm dark:border-white/[0.08]">
            <Sparkles className="size-5 text-accent dark:text-emerald-300" aria-hidden="true" />
            <h2 className="mt-3 font-display text-lg font-bold">No tailored resumes yet</h2>
            <p className="mt-1 mb-4 max-w-md text-sm text-ink-muted">
              Paste any target job description to build a role-specific tailored version with ATS feedback.
            </p>
            <Link className={ctaSoftPrimary} href="/tailor">
              <Sparkles aria-hidden="true" className="size-3.5" />
              <span>Tailor for a New Job</span>
            </Link>
          </div>
        )}

        {!isLoading && Boolean(selected?.length) && displayed?.length === 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-5 text-sm dark:border-white/[0.08]">
            <div>
              <p className="font-semibold text-ink">No matching resumes</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Nothing in {filter === "all" ? "My Resumes" : `the ${filter} filter`} matched &ldquo;{query.trim()}&rdquo;.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {filter !== "all" || sortBy !== "updated" ? (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className={ctaOutlineButton}
                >
                  Reset filters
                </button>
              ) : null}
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className={ctaOutlineButton}
                >
                  Clear search
                </button>
              ) : null}
            </div>
          </div>
        )}

        {displayed && !isLoading && selectionMode && (owned?.length ?? 0) >= 2 && (
          <div
            role="region"
            aria-label="Bulk resume actions"
            className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-accent/35 bg-surface px-4 py-2.5 shadow-2xs dark:border-emerald-400/30"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold tabular-nums text-ink">
                {activeSelectedIds.length} selected
              </span>
              <button
                type="button"
                disabled={bulkBusy || displayed.length === 0}
                onClick={() => {
                  const visibleIds = displayed.map((r) => r.id);
                  const allSelected = visibleIds.every((id) => activeSelectedSet.has(id));
                  if (allSelected) {
                    setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
                  } else {
                    setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
                  }
                }}
                className={ctaOutlineButton}
              >
                {displayed.length > 0 && displayed.every((r) => activeSelectedSet.has(r.id))
                  ? "Deselect all"
                  : "Select all"}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={bulkBusy || activeSelectedIds.length === 0}
                onClick={() => void bulkDuplicateSelected()}
                className={ctaOutlineButton}
              >
                <Copy aria-hidden="true" className="size-3.5" />
                <span>Duplicate ({Math.min(activeSelectedIds.length, 10)})</span>
              </button>
              <button
                type="button"
                disabled={bulkBusy || activeSelectedIds.length === 0}
                onClick={() => setBulkDeleteOpen(true)}
                className="inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 disabled:opacity-45 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
                <span>Delete ({activeSelectedIds.length})</span>
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                aria-label="Exit selection mode"
                onClick={exitSelectionMode}
                className={ctaOutlineButton}
              >
                <X aria-hidden="true" className="size-3.5" />
                <span>Done</span>
              </button>
            </div>
          </div>
        )}

        {displayed && !isLoading && (
          <div
            data-testid="dashboard-card-grid"
            className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6"
          >
            {displayed.map((resume, cardIndex) => {
              const path = `/resumes/${resume.id}`;
              const isBase = resume.kind === "base";
              const isCardSelected = selectionMode && activeSelectedSet.has(resume.id);
              const displayTitle = isBase
                ? resume.title.replace(/\s*\(Base\)\s*$/i, "").trim() || resume.title
                : resume.title;
              const rawJobTitle = resume.job_title?.trim() || "";
              const targetRole =
                rawJobTitle &&
                rawJobTitle !== resume.title.trim() &&
                !(isBase && /^base(\s+career)?\s+profile$/i.test(rawJobTitle))
                  ? rawJobTitle.replace(/\s+—\s+/g, " · ")
                  : null;
              const scoreMeta =
                cardMetrics.get(resume.id) ?? resolveDashboardCardScoreDisplay(resume);
              const atsScore = scoreMeta.atsCompatibilityScore;
              const jobMatchScore = scoreMeta.jobMatchScore;
              const qualityScore = scoreMeta.resumeQualityScore;

              return (
                <article
                  key={resume.id}
                  className={`group relative flex h-full min-w-0 flex-col rounded-2xl border bg-surface shadow-[var(--shadow-surface)] transition-[border-color,box-shadow] duration-150 dark:border-white/[0.08] ${
                    isCardSelected
                      ? "border-accent ring-2 ring-accent/35 dark:border-emerald-400"
                      : "border-border hover:border-accent/40 dark:hover:border-emerald-400/35"
                  }`}
                >
                  {selectionMode ? (
                    <button
                      type="button"
                      aria-label={`Select ${displayTitle}`}
                      aria-pressed={isCardSelected}
                      onClick={() => toggleSelectResume(resume.id)}
                      className={`absolute top-2.5 right-2.5 z-20 inline-flex min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 items-center justify-center rounded-xl border shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        isCardSelected
                          ? "border-accent bg-primary text-primary-ink"
                          : "border-border bg-elevated/95 text-ink-muted hover:border-accent/50 dark:border-white/15"
                      }`}
                    >
                      <Check
                        aria-hidden="true"
                        className={`size-4 transition-opacity ${
                          isCardSelected ? "opacity-100" : "opacity-25"
                        }`}
                      />
                    </button>
                  ) : null}

                  <div
                    aria-hidden="true"
                    className="studio-desk-bg relative h-[250px] overflow-hidden rounded-t-2xl border-b border-border/80 px-3.5 pt-3.5 dark:border-white/[0.08]"
                  >
                    <LazyResumePreview index={cardIndex} resume={resume} />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white via-white/70 to-transparent dark:from-[#14141B] dark:via-[#14141B]/75 dark:to-transparent" />
                  </div>

                  <div className="flex flex-1 flex-col gap-2.5 p-4">
                    <div className="min-w-0 sm:min-h-[2.625rem]">
                      <h2 className="min-w-0 font-display text-[15px] leading-snug font-semibold text-ink">
                        <Link
                          href={path}
                          title={resume.title}
                          onClick={(event) => {
                            if (selectionMode) {
                              event.preventDefault();
                              toggleSelectResume(resume.id);
                            }
                          }}
                          className="flex min-h-11 sm:min-h-0 -my-2.5 sm:my-0 items-center truncate transition-colors after:absolute after:inset-0 after:z-0 group-hover:text-accent dark:group-hover:text-emerald-300"
                        >
                          <span className="truncate">{displayTitle}</span>
                        </Link>
                      </h2>
                      {targetRole ? (
                        <p
                          title={targetRole}
                          className="mt-0.5 truncate text-xs font-medium text-ink-muted"
                        >
                          {targetRole}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {!resume.published || isBase || resume.kind === "tailored" ? (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            isBase
                              ? "border-accent/20 bg-accent-soft text-accent dark:border-emerald-400/25 dark:text-emerald-300"
                              : "border-border bg-canvas text-ink-muted dark:border-white/10"
                          }`}
                        >
                          {isBase ? "Base" : resume.kind === "tailored" ? "Tailored" : "Draft"}
                        </span>
                      ) : null}

                      {resume.published ? (
                        <button
                          type="button"
                          onClick={() => setSharingResume(resume)}
                          title="This resume has an active public sharing link."
                          aria-label={`Published${resume.publication_mode ? ` (${resume.publication_mode === "live" ? "Live version" : "Fixed version"})` : ""} — manage sharing for ${resume.title}`}
                          className="relative z-10 -my-2.5 inline-flex min-h-11 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:my-0 sm:min-h-0"
                        >
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 transition hover:border-emerald-300 hover:bg-emerald-100 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25">
                            <Globe aria-hidden="true" className="size-3 shrink-0" />
                            <span>Published</span>
                          </span>
                        </button>
                      ) : null}

                      {atsScore !== null ? (
                        <span
                          title="Estimated ATS structure & formatting compatibility"
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            atsScore >= 80
                              ? "border-emerald-200/80 bg-emerald-50/75 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-300"
                              : "border-amber-200 bg-amber-50/80 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/12 dark:text-amber-300"
                          }`}
                        >
                          ATS compatibility {atsScore}/100
                        </span>
                      ) : scoreMeta.statusTag === "not_analyzed" ? (
                        <span className="rounded-full border border-border bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-muted dark:border-white/10">
                          Not analyzed
                        </span>
                      ) : null}

                      {scoreMeta.kind === "tailored" ? (
                        jobMatchScore !== null ? (
                          <span
                            title="Verified qualification & keyword fit against target job description"
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                              jobMatchScore >= 70
                                ? "border-emerald-200/80 bg-emerald-50/75 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-300"
                                : jobMatchScore >= 45
                                  ? "border-amber-200 bg-amber-50/80 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/12 dark:text-amber-300"
                                  : "border-rose-200 bg-rose-50/80 text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/12 dark:text-rose-300"
                            }`}
                          >
                            Job match {jobMatchScore}/100
                          </span>
                        ) : scoreMeta.statusTag === "update_needed" ? (
                          <span className="rounded-full border border-amber-200 bg-amber-50/80 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/12 dark:text-amber-300">
                            Update analysis
                          </span>
                        ) : null
                      ) : qualityScore !== null ? (
                        <span
                          title="Resume clarity, completeness, and impact quality"
                          className="rounded-full border border-border bg-canvas px-2 py-0.5 text-[11px] font-semibold tabular-nums text-ink-muted dark:border-white/10 dark:text-ink-muted"
                        >
                          Resume quality {qualityScore}/100
                        </span>
                      ) : null}

                      {scoreMeta.kind === "tailored" && scoreMeta.missingMandatoryCount > 0 ? (
                        <span
                          title="Mandatory requirements without verified evidence in this resume"
                          className="rounded-full border border-rose-200 bg-rose-50/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/12 dark:text-rose-300"
                        >
                          {scoreMeta.missingMandatoryCount}{" "}
                          {scoreMeta.missingMandatoryCount === 1 ? "gap" : "gaps"}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/80 pt-2.5 dark:border-white/[0.08]">
                      <time
                        dateTime={resume.updated_at}
                        title={new Date(resume.updated_at).toLocaleString()}
                        className="min-w-0 truncate text-[11px] font-medium text-ink-muted"
                      >
                        {formatRelativeEditedTime(resume.updated_at)}
                      </time>

                      <div className="relative z-10 flex shrink-0 items-center gap-1.5">
                        <Link
                          className={cardActionOutline}
                          href={path}
                          onMouseEnter={() => scheduleResumePrefetch(resume.id)}
                          onMouseLeave={cancelResumePrefetch}
                        >
                          <Pencil aria-hidden="true" className="size-3.5" />
                          <span>Edit</span>
                        </Link>
                        <button
                          type="button"
                          aria-label={`Download ${resume.title} as PDF`}
                          title="Save as PDF"
                          className={`${cardActionOutline} min-w-11 sm:min-w-0 sm:w-8 px-0`}
                          onClick={() => void handlePrintCard(resume)}
                        >
                          <Printer aria-hidden="true" className="size-3.5" />
                        </button>
                        <details
                          className="group/actions relative"
                          onKeyDown={(event) => {
                            if (event.key !== "Escape") return;
                            event.currentTarget.open = false;
                            event.currentTarget.querySelector("summary")?.focus();
                          }}
                        >
                          <summary
                            aria-label={`More actions for ${resume.title}`}
                            className={`${cardActionOutline} min-w-11 sm:min-w-0 sm:w-8 cursor-pointer list-none px-0 [&::-webkit-details-marker]:hidden`}
                          >
                            <MoreHorizontal aria-hidden="true" className="size-4" />
                          </summary>
                          <div className="absolute right-0 bottom-full z-20 mb-2 w-48 rounded-xl border border-border bg-elevated p-1.5 shadow-lg dark:border-white/10 dark:shadow-[0_18px_42px_-10px_rgba(0,0,0,0.85)]">
                            {resume.published ? (
                              <>
                                <button
                                  type="button"
                                  className={menuItem}
                                  onClick={(event) => {
                                    event.currentTarget.closest("details")?.removeAttribute("open");
                                    setSharingResume(resume);
                                  }}
                                >
                                  <Share2 aria-hidden="true" className="size-3.5 text-ink-muted" />
                                  <span>Manage sharing</span>
                                </button>
                                <button
                                  type="button"
                                  className={menuItem}
                                  onClick={(event) => {
                                    event.currentTarget.closest("details")?.removeAttribute("open");
                                    void handleCopyPublicLink(resume);
                                  }}
                                >
                                  <Link2 aria-hidden="true" className="size-3.5 text-ink-muted" />
                                  <span>Copy public link</span>
                                </button>
                                <button
                                  type="button"
                                  className={menuItem}
                                  onClick={(event) => {
                                    event.currentTarget.closest("details")?.removeAttribute("open");
                                    void handleOpenPublishedResume(resume);
                                  }}
                                >
                                  <ExternalLink aria-hidden="true" className="size-3.5 text-ink-muted" />
                                  <span>Open published resume</span>
                                </button>
                                <div className="my-1 border-t border-border/70 dark:border-white/[0.08]" />
                              </>
                            ) : (
                              <button
                                type="button"
                                className={menuItem}
                                onClick={(event) => {
                                  event.currentTarget.closest("details")?.removeAttribute("open");
                                  setSharingResume(resume);
                                }}
                              >
                                <Share2 aria-hidden="true" className="size-3.5 text-ink-muted" />
                                <span>Manage sharing</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              className={menuItem}
                              onClick={(event) => {
                                event.currentTarget.closest("details")?.removeAttribute("open");
                                void copy(resume);
                              }}
                            >
                              <Copy aria-hidden="true" className="size-3.5 text-ink-muted" />Duplicate
                            </button>
                            <button
                              type="button"
                              className={menuItem}
                              onClick={(event) => {
                                event.currentTarget.closest("details")?.removeAttribute("open");
                                setRenameDraft(resume.title);
                                setRenaming(resume);
                              }}
                            >
                              <PenLine aria-hidden="true" className="size-3.5 text-ink-muted" />Rename
                            </button>
                            {resume.published ? (
                              <button
                                type="button"
                                className={menuItem}
                                onClick={(event) => {
                                  event.currentTarget.closest("details")?.removeAttribute("open");
                                  setUnpublishError(null);
                                  setUnpublishTarget(resume);
                                }}
                              >
                                <Globe aria-hidden="true" className="size-3.5 text-ink-muted" />
                                <span>Unpublish</span>
                              </button>
                            ) : null}
                            <button
                              type="button"
                              className={`${menuItem} text-red-700 dark:text-red-300`}
                              aria-label={`Delete ${resume.title}`}
                              onClick={(event) => {
                                event.currentTarget.closest("details")?.removeAttribute("open");
                                setRemoved(resume);
                              }}
                            >
                              <Trash2 aria-hidden="true" className="size-3.5" />Delete
                            </button>
                          </div>
                        </details>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}

            {filter === "all" && !query.trim() && (
              <div
                className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border-strong)] bg-surface/50 p-5 text-center dark:border-white/12 dark:bg-surface/30"
              >
                <span className="grid size-10 place-items-center rounded-xl border border-accent/20 bg-accent-soft text-accent dark:border-emerald-400/25 dark:text-emerald-300">
                  <Sparkles aria-hidden="true" className="size-4.5" />
                </span>
                <div className="space-y-1">
                  <h2 className="font-display text-base font-semibold text-ink">
                    {owned?.length ? "Start a targeted draft" : "Create your first resume"}
                  </h2>
                  <p className="max-w-56 text-xs leading-relaxed text-ink-muted">
                    Adapt your Career Profile for a specific role, or begin with a clean sheet.
                  </p>
                </div>
                <div className="flex w-full max-w-[228px] flex-col items-stretch gap-2 pt-1">
                  <Link className={`${ctaSoftPrimary} whitespace-nowrap`} href="/tailor">
                    <Sparkles aria-hidden="true" className="size-3.5 shrink-0" />
                    <span>Tailor for a new job</span>
                  </Link>
                  <Link className={`${ctaOutlineButton} whitespace-nowrap`} href="/create?mode=blank">
                    <FilePlus aria-hidden="true" className="size-3.5 shrink-0" />
                    <span>Create a blank resume</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <dialog
        ref={renameDialog}
        onClose={() => setRenaming(null)}
        aria-labelledby="rename-resume-title"
        className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50 dark:border-white/10 print:hidden"
      >
        <h2 id="rename-resume-title" className="font-display text-lg font-bold">Rename resume</h2>
        <form className="mt-3 space-y-4" onSubmit={saveRename}>
          <label className="grid gap-1.5 text-xs font-medium text-ink-muted">
            <span>Resume title</span>
            <input
              type="text"
              required
              maxLength={200}
              value={renameDraft}
              onChange={(event) => setRenameDraft(event.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-canvas/55 px-3 text-sm text-ink focus:border-emerald-500/60 focus:outline-none dark:border-white/[0.1] dark:bg-[#1E1E28]"
            />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={secondaryClass} onClick={() => renameDialog.current?.close()}>Cancel</button>
            <button
              type="submit"
              disabled={busy || !renameDraft.trim()}
              className={ctaSoftPrimary}
            >
              Save title
            </button>
          </div>
        </form>
      </dialog>

      <dialog
        ref={dialog}
        onClose={() => setRemoved(null)}
        aria-labelledby="delete-resume-title"
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/50 dark:border-white/10 print:hidden"
      >
        <h2 id="delete-resume-title" className="font-display text-lg font-bold">Delete resume?</h2>
        <p className="mt-2 text-sm text-ink-muted">
          {removed?.title} will be deleted and any public link will stop working.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={secondaryClass} onClick={() => dialog.current?.close()}>Cancel</button>
          <button
            type="button"
            className="rounded-xl bg-red-700 px-3 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            disabled={busy}
            onClick={deleteSaved}
          >
            Delete resume
          </button>
        </div>
      </dialog>

      {bulkDeleteOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-delete-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div
            ref={bulkDeleteDialogRef}
            tabIndex={-1}
            className="w-full max-w-md rounded-2xl border border-border bg-elevated p-5 shadow-xl dark:border-white/[0.12]"
          >
            <h2 id="bulk-delete-title" className="font-display text-lg font-bold text-ink">
              Delete {selectedBulkResumes.length}{" "}
              {selectedBulkResumes.length === 1 ? "resume" : "resumes"}?
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              This permanently removes the selected resumes and stops any active public links. This action cannot be undone.
            </p>
            <ul className="mt-3 max-h-36 space-y-1 overflow-y-auto rounded-xl border border-border/80 bg-canvas/70 px-3 py-2 text-xs text-ink dark:border-white/[0.08]">
              {selectedBulkResumes.slice(0, 5).map((item) => (
                <li key={item.id} className="truncate font-medium">
                  • {item.title}
                </li>
              ))}
              {selectedBulkResumes.length > 5 ? (
                <li className="text-ink-muted">
                  and {selectedBulkResumes.length - 5} more…
                </li>
              ) : null}
            </ul>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setBulkDeleteOpen(false)}
                className={secondaryClass}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void confirmBulkDelete()}
                className="inline-flex min-h-10 items-center rounded-xl bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {bulkBusy
                  ? "Deleting…"
                  : `Delete ${selectedBulkResumes.length} ${selectedBulkResumes.length === 1 ? "resume" : "resumes"}`}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ManageSharingDialog
        resume={sharingResume}
        onClose={() => setSharingResume(null)}
        onPublicationChange={applyPublicationState}
      />

      <UnpublishConfirmDialog
        open={Boolean(unpublishTarget)}
        resumeTitle={unpublishTarget?.title ?? ""}
        busy={unpublishBusy}
        error={unpublishError}
        onCancel={() => {
          if (unpublishBusy) return;
          setUnpublishTarget(null);
          setUnpublishError(null);
        }}
        onConfirm={() => void confirmUnpublish()}
      />

      {manualCopyLink ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="manual-copy-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div
            ref={manualCopyDialogRef}
            tabIndex={-1}
            className="w-full max-w-md rounded-2xl border border-border bg-elevated p-5 shadow-xl dark:border-white/[0.12]"
          >
            <h2 id="manual-copy-title" className="font-display text-base font-semibold text-ink">
              Public link — {manualCopyLink.title}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">{manualCopyLink.reason}</p>
            <input
              type="text"
              readOnly
              value={manualCopyLink.url}
              onFocus={(event) => event.target.select()}
              className="mt-3 h-10 w-full rounded-lg border border-border bg-canvas px-3 text-xs text-ink dark:border-white/[0.1]"
            />
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <a
                href={manualCopyLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className={ctaOutlineButton}
              >
                <ExternalLink aria-hidden="true" className="size-3.5" />
                <span>Open published resume</span>
              </a>
              <button
                type="button"
                onClick={() => setManualCopyLink(null)}
                className={ctaSoftPrimary}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {print && (
        <div
          aria-hidden="true"
          data-rb-dashboard-print="true"
          className="pointer-events-none fixed -top-[10000px] left-0 -z-50 w-[840px] opacity-0 print:static print:opacity-100"
        >
          <LazyPrintRenderer
            templateId={print.template_id}
            spacingMode={print.spacing_mode}
            content={print.tailored_content}
            syncPrintPageRule
            enablePrintRoot
          />
        </div>
      )}
    </AppShell>
  );
}

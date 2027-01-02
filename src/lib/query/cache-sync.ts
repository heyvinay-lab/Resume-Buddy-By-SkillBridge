import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query/query-keys";
import type { PublicationSummary } from "@/lib/resume/publication";
import type { ResumeListItem, TailoredResume } from "@/types/resume";

export interface ResumesListCacheShape {
  status: string;
  resumes: ResumeListItem[];
}

export interface ResumeDetailCacheShape {
  status: string;
  resume: TailoredResume;
}

export interface PublishedLinksCacheShape {
  status?: string;
  publication: PublicationSummary | null;
  publicUrl?: string | null;
  shareAvailable?: boolean;
}

export interface RevisionStamped {
  revision?: number | null;
  updated_at?: string | null;
}

/**
 * Prevents stale/late responses from rolling back newer cached resume revisions.
 */
export function shouldAcceptResumeRevision(
  existing: RevisionStamped | null | undefined,
  incoming: RevisionStamped
): boolean {
  if (!existing) return true;
  const existingRev = typeof existing.revision === "number" ? existing.revision : 0;
  const incomingRev = typeof incoming.revision === "number" ? incoming.revision : 0;
  if (incomingRev < existingRev) return false;
  if (incomingRev > existingRev) return true;

  if (existing.updated_at && incoming.updated_at) {
    const existingMs = Date.parse(existing.updated_at);
    const incomingMs = Date.parse(incoming.updated_at);
    if (Number.isFinite(existingMs) && Number.isFinite(incomingMs) && incomingMs < existingMs) {
      return false;
    }
  }
  return true;
}

function toListItemSummary(resume: TailoredResume): ResumeListItem {
  return {
    id: resume.id,
    user_id: resume.user_id,
    title: resume.title,
    kind: resume.kind,
    revision: resume.revision,
    job_title: resume.job_title ?? null,
    published: resume.published ?? false,
    publication_mode: resume.publication_mode ?? null,
    published_updated_at: resume.published_updated_at ?? null,
    template_id: resume.template_id,
    spacing_mode: resume.spacing_mode,
    ats_score_after: resume.ats_score_after,
    analysis_snapshot: resume.tailored_content?.analysis_snapshot ?? null,
    created_at: resume.created_at,
    updated_at: resume.updated_at,
    tailored_content: resume.tailored_content,
  };
}

/**
 * Updates resume detail and summary list caches only when the incoming revision
 * is at least as recent as the currently cached state.
 */
export function syncResumeRevisionCache(
  queryClient: QueryClient | null | undefined,
  uid: string | undefined,
  resume: TailoredResume,
  options?: { insertIfMissing?: boolean }
) {
  if (!queryClient || !uid || (resume.user_id && resume.user_id !== uid)) return;

  queryClient.setQueryData<ResumeDetailCacheShape>(
    queryKeys.resume(uid, resume.id),
    (prev) => {
      if (prev?.resume && !shouldAcceptResumeRevision(prev.resume, resume)) {
        return prev;
      }
      return { status: "ok", resume };
    }
  );

  queryClient.setQueryData<ResumesListCacheShape>(
    queryKeys.resumes(uid),
    (prev) => {
      if (!prev?.resumes) return prev;
      const summary = toListItemSummary(resume);
      const existing = prev.resumes.find((entry) => entry.id === resume.id);
      if (existing) {
        if (!shouldAcceptResumeRevision(existing, resume)) {
          return prev;
        }
        return {
          ...prev,
          resumes: prev.resumes.map((entry) =>
            entry.id === resume.id ? { ...entry, ...summary } : entry
          ),
        };
      }
      if (!options?.insertIfMissing) return prev;
      return {
        ...prev,
        resumes: [summary, ...prev.resumes],
      };
    }
  );
}

/** Synchronizes React Query caches immediately after duplicating or creating a resume. */
export function syncCreatedResumeCache(
  queryClient: QueryClient | null | undefined,
  uid: string | undefined,
  resume: TailoredResume
) {
  if (!queryClient || !uid) return;
  syncResumeRevisionCache(queryClient, uid, resume, { insertIfMissing: true });
  void queryClient.invalidateQueries({ queryKey: queryKeys.resumes(uid) });
}

/** Removes deleted resume records from list, detail, share-link, and settings caches. */
export function syncDeletedResumeCache(
  queryClient: QueryClient | null | undefined,
  uid: string | undefined,
  resumeId: string
) {
  if (!queryClient || !uid) return;
  queryClient.setQueryData<ResumesListCacheShape>(queryKeys.resumes(uid), (prev) =>
    prev?.resumes
      ? { ...prev, resumes: prev.resumes.filter((entry) => entry.id !== resumeId) }
      : prev
  );
  queryClient.removeQueries({ queryKey: queryKeys.resume(uid, resumeId) });
  queryClient.removeQueries({ queryKey: queryKeys.publishedLinks(uid, resumeId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.settings(uid) });
}

/** Updates published-link caches alongside dashboard resume cards and settings link count. */
export function syncPublicationCache(
  queryClient: QueryClient | null | undefined,
  uid: string | undefined,
  resumeId: string,
  result: PublishedLinksCacheShape
) {
  if (!queryClient || !uid) return;
  const pub = result.publication;
  const isPublished = Boolean(pub?.published);
  const mode = isPublished ? (pub?.settings?.mode ?? null) : null;
  const nowIso = new Date().toISOString();

  queryClient.setQueryData(queryKeys.publishedLinks(uid, resumeId), result);
  queryClient.setQueryData<ResumeDetailCacheShape>(queryKeys.resume(uid, resumeId), (prev) =>
    prev?.resume
      ? {
          ...prev,
          resume: {
            ...prev.resume,
            published: isPublished,
            publication_mode: mode,
            published_updated_at: isPublished ? (prev.resume.published_updated_at ?? nowIso) : null,
          },
        }
      : prev
  );
  queryClient.setQueryData<ResumesListCacheShape>(queryKeys.resumes(uid), (prev) =>
    prev?.resumes
      ? {
          ...prev,
          resumes: prev.resumes.map((entry) =>
            entry.id === resumeId
              ? {
                  ...entry,
                  published: isPublished,
                  publication_mode: mode,
                  published_updated_at: isPublished ? (entry.published_updated_at ?? nowIso) : null,
                }
              : entry
          ),
        }
      : prev
  );
  void queryClient.invalidateQueries({ queryKey: queryKeys.resumes(uid) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.settings(uid) });
}

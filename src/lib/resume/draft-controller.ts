import { ApiClientError } from "@/lib/api/client";
import type { TailoredResume } from "@/types/resume";

export type SaveStatus =
  | "saved"
  | "pending"
  | "local"
  | "offline"
  | "saving"
  | "retrying"
  | "failed"
  | "conflict"
  | "reauth";

export type AuthSyncState = "AUTHENTICATED" | "REAUTH_REQUIRED";

export type CloudSyncState =
  | "CLEAN"
  | "DIRTY"
  | "SAVING"
  | "RETRYING"
  | "SAVED"
  | "FAILED"
  | "OFFLINE"
  | "CONFLICT";

export type LocalDurabilityState =
  | "NOT_NEEDED"
  | "PENDING"
  | "DURABLE"
  | "FAILED"
  | "UNAVAILABLE";

export interface DraftSyncState {
  auth: AuthSyncState;
  cloud: CloudSyncState;
  local: LocalDurabilityState;
  hasHistoricalDraft?: boolean;
}

export interface SaveStatusPresentation {
  legacyStatus: SaveStatus;
  text: string;
  shortText: string;
  detail: string;
  tone: "ok" | "neutral" | "warn" | "danger";
  showReauthLink: boolean;
  showRetryButton: boolean;
  showSaveNowButton: boolean;
  showConflictActions: boolean;
  showSpinner: boolean;
}

export type SaveErrorKind = "conflict" | "reauth" | "retryable" | "permanent";

export const MAX_AUTO_RETRIES = 3;
export const BASE_RETRY_DELAY_MS = 1500;
export const MAX_RETRY_DELAY_MS = 15_000;

export interface ConflictInfo {
  reason: "server_conflict" | "other_tab" | "offline_stale_base";
  localTitle: string;
  localRevisionBase: number;
  localUpdatedAtMs?: number;
  serverTitle: string;
  serverRevision: number;
  serverUpdatedAt?: string | null;
  serverSnapshotAvailable?: boolean;
  changedAreas: string[];
}

export interface DraftSyncRefs {
  latest: TailoredResume;
  saved: TailoredResume;
  undoStack: TailoredResume[];
  redoStack: TailoredResume[];
  blocked: boolean;
  error: string;
  status: SaveStatus;
}

export function isDraftDirtyWithInFlight(params: {
  nextHash: string;
  savedHash: string;
  inFlightHash: string | null;
}): boolean {
  if (params.nextHash !== params.savedHash) return true;
  if (params.inFlightHash !== null && params.inFlightHash !== params.nextHash) {
    return true;
  }
  return false;
}

export function canApplyFreshServerVersion(params: {
  expectedResumeId: string;
  currentMinRevision: number;
  seqBeforeFetch: number;
  currentSeq: number;
  fetched: TailoredResume;
}):
  | { ok: true }
  | { ok: false; reason: "id_mismatch" | "stale_revision" | "edited_during_fetch" } {
  if (params.fetched.id !== params.expectedResumeId) {
    return { ok: false, reason: "id_mismatch" };
  }
  if ((params.fetched.revision ?? 0) < params.currentMinRevision) {
    return { ok: false, reason: "stale_revision" };
  }
  if (params.currentSeq !== params.seqBeforeFetch) {
    return { ok: false, reason: "edited_during_fetch" };
  }
  return { ok: true };
}

export function canCommitConflictResolution(params: {
  mounted: boolean;
  resolveSeq: number;
  currentResolveSeq: number;
  capturedUid: string;
  currentUid: string;
  expectedResumeId: string;
  currentResumeId: string;
  capturedGeneration: number;
  currentGeneration: number;
  capturedConflictId: number;
  currentConflictId: number;
  seqBeforeFetch: number;
  currentSeq: number;
  currentMinRevision: number;
  fetched: TailoredResume;
}):
  | { ok: true }
  | { ok: false; reason: "superseded" | "id_mismatch" | "stale_revision" | "edited_during_fetch" } {
  if (
    !params.mounted ||
    params.resolveSeq !== params.currentResolveSeq ||
    params.capturedUid !== params.currentUid ||
    params.expectedResumeId !== params.currentResumeId ||
    params.capturedGeneration !== params.currentGeneration ||
    params.capturedConflictId !== params.currentConflictId
  ) {
    return { ok: false, reason: "superseded" };
  }
  return canApplyFreshServerVersion({
    expectedResumeId: params.expectedResumeId,
    currentMinRevision: params.currentMinRevision,
    seqBeforeFetch: params.seqBeforeFetch,
    currentSeq: params.currentSeq,
    fetched: params.fetched,
  });
}

export type HydrationDecision =
  | "ignore_stale_generation"
  | "auto_apply"
  | "conflict_stale_base"
  | "conflict_edited_during_read"
  | "conflict_server_changed"
  | "conflict_multiple_branches"
  | "conflict_ambiguous_discard_history";

export function shouldAutoApplyRecoveredDraft(params: {
  dirtyBranchCount: number;
  hasDiscardedSibling?: boolean;
  branchBaseRevision: number;
  currentServerRevision: number;
  seqBeforeRead: number;
  currentSeq: number;
  generationBeforeRead: number;
  currentGeneration: number;
  serverRevAtRead: number;
}): HydrationDecision {
  if (params.generationBeforeRead !== params.currentGeneration) {
    return "ignore_stale_generation";
  }
  if (params.currentSeq !== params.seqBeforeRead) {
    return "conflict_edited_during_read";
  }
  if (params.currentServerRevision !== params.serverRevAtRead) {
    return "conflict_server_changed";
  }
  if (params.dirtyBranchCount > 1) {
    return "conflict_multiple_branches";
  }
  if (params.hasDiscardedSibling) {
    return "conflict_ambiguous_discard_history";
  }
  if (params.branchBaseRevision !== params.currentServerRevision) {
    return "conflict_stale_base";
  }
  return "auto_apply";
}

export function shouldAcceptLocalAck(params: {
  attemptId: number;
  currentAttemptId: number;
  seq: number;
  currentSeq: number;
  generation: number;
  currentGeneration: number;
  payloadHash: string;
  currentHash: string;
}): boolean {
  return (
    params.attemptId === params.currentAttemptId &&
    params.seq === params.currentSeq &&
    params.generation === params.currentGeneration &&
    params.payloadHash === params.currentHash
  );
}

export function deriveSavePresentation(
  state: DraftSyncState,
  customError?: string
): SaveStatusPresentation {
  const { auth, cloud, local, hasHistoricalDraft = false } = state;
  const localUnbacked = local === "FAILED" || local === "UNAVAILABLE";

  if (auth === "REAUTH_REQUIRED" && cloud === "CONFLICT") {
    const text =
      local === "DURABLE"
        ? "Newer version available — sign in again to sync (local backup saved)."
        : local === "PENDING"
          ? hasHistoricalDraft
            ? "Sign in again to sync. A previous draft is available. Backup of your latest changes is in progress."
            : "Newer version available — sign in again to sync (backup in progress)."
          : localUnbacked
            ? hasHistoricalDraft
              ? "Sign in again to sync. A previous draft is available. Your latest changes are not backed up. Keep this page open."
              : "Newer version available — sign in again to sync (not backed up)."
            : "Newer version available — sign in again to sync.";
    return {
      legacyStatus: "conflict",
      text,
      shortText: "Conflict",
      detail: localUnbacked || hasHistoricalDraft ? text : customError || text,
      tone: "danger",
      showReauthLink: true,
      showRetryButton: true,
      showSaveNowButton: false,
      showConflictActions: true,
      showSpinner: false,
    };
  }

  if (auth === "REAUTH_REQUIRED") {
    const text =
      local === "DURABLE"
        ? "Sign in again to sync. Changes are saved on this device."
        : local === "PENDING"
          ? hasHistoricalDraft
            ? "Sign in again to sync. A previous draft is available. Backup of your latest changes is in progress."
            : "Sign in again to sync. Local backup is in progress."
          : localUnbacked
            ? hasHistoricalDraft
              ? "Sign in again to sync. A previous draft is available. Your latest changes are not backed up. Keep this page open."
              : "Sign in again to sync. Changes are not backed up. Keep this page open."
            : "Sign in again to sync.";
    return {
      legacyStatus: "reauth",
      text,
      shortText: localUnbacked ? "Sign in!" : "Sign in",
      detail: customError || text,
      tone: "danger",
      showReauthLink: true,
      showRetryButton: true,
      showSaveNowButton: false,
      showConflictActions: false,
      showSpinner: false,
    };
  }

  if (cloud === "CONFLICT") {
    const text =
      local === "PENDING"
        ? hasHistoricalDraft
          ? "A previous draft is available. Backup of your latest changes is in progress."
          : "Newer version available — local backup in progress."
        : localUnbacked
          ? hasHistoricalDraft
            ? "A previous draft is available. Your latest changes are not backed up. Keep this page open."
            : "Newer version available — changes are not backed up. Keep this page open."
          : "Newer version available";
    return {
      legacyStatus: "conflict",
      text,
      shortText: "Conflict",
      detail:
        localUnbacked
          ? text
          : customError ||
            (local === "DURABLE"
              ? "Newer version available. Your edits are backed up on this device."
              : text),
      tone: "danger",
      showReauthLink: false,
      showRetryButton: false,
      showSaveNowButton: false,
      showConflictActions: true,
      showSpinner: false,
    };
  }

  if (cloud === "OFFLINE") {
    if (localUnbacked) {
      const text = "Offline — changes are not backed up. Keep this page open.";
      return {
        legacyStatus: "failed",
        text,
        shortText: "Not saved",
        detail: customError || text,
        tone: "danger",
        showReauthLink: false,
        showRetryButton: false,
        showSaveNowButton: true,
        showConflictActions: false,
        showSpinner: false,
      };
    }
    if (local === "PENDING") {
      const text = "Offline — local backup is in progress.";
      return {
        legacyStatus: "pending",
        text,
        shortText: "Saving…",
        detail: customError || text,
        tone: "warn",
        showReauthLink: false,
        showRetryButton: false,
        showSaveNowButton: true,
        showConflictActions: false,
        showSpinner: true,
      };
    }
    const text = "Offline — changes saved on this device.";
    return {
      legacyStatus: "offline",
      text,
      shortText: "Offline",
      detail: customError || text,
      tone: "warn",
      showReauthLink: false,
      showRetryButton: false,
      showSaveNowButton: true,
      showConflictActions: false,
      showSpinner: false,
    };
  }

  if (cloud === "RETRYING") {
    const text = "Reconnecting…";
    return {
      legacyStatus: "retrying",
      text,
      shortText: "Retry…",
      detail:
        customError ||
        (localUnbacked
          ? "Reconnecting… Changes are not backed up locally. Keep this page open."
          : text),
      tone: "warn",
      showReauthLink: false,
      showRetryButton: false,
      showSaveNowButton: false,
      showConflictActions: false,
      showSpinner: true,
    };
  }

  if (cloud === "SAVING") {
    const text = "Saving…";
    return {
      legacyStatus: "saving",
      text,
      shortText: "Saving…",
      detail:
        customError ||
        (localUnbacked
          ? "Saving… Local browser backup is unavailable; keep this page open."
          : text),
      tone: "neutral",
      showReauthLink: false,
      showRetryButton: false,
      showSaveNowButton: false,
      showConflictActions: false,
      showSpinner: true,
    };
  }

  if (cloud === "FAILED") {
    const text = localUnbacked
      ? "Couldn't save changes — not backed up."
      : "Couldn't save changes";
    const detail =
      customError ||
      (local === "DURABLE"
        ? "Couldn't save changes. Your edits are saved on this device."
        : local === "PENDING"
          ? "Couldn't save changes. Local backup is in progress."
          : "Couldn't save changes and changes are not backed up. Keep this page open.");
    return {
      legacyStatus: "failed",
      text,
      shortText: localUnbacked ? "Not saved" : "Retry",
      detail,
      tone: "danger",
      showReauthLink: false,
      showRetryButton: true,
      showSaveNowButton: false,
      showConflictActions: false,
      showSpinner: false,
    };
  }

  if (cloud === "DIRTY") {
    if (localUnbacked) {
      const text = hasHistoricalDraft
        ? "A previous draft is available. Your latest changes are not backed up. Keep this page open."
        : "Your latest changes are only in this tab (not backed up). Keep this tab open and retry saving before leaving.";
      return {
        legacyStatus: "failed",
        text,
        shortText: "Not saved",
        detail: customError || text,
        tone: "danger",
        showReauthLink: false,
        showRetryButton: true,
        showSaveNowButton: true,
        showConflictActions: false,
        showSpinner: false,
      };
    }
    if (local === "PENDING") {
      return {
        legacyStatus: "pending",
        text: "Saving…",
        shortText: "Saving…",
        detail:
          customError ||
          (hasHistoricalDraft
            ? "A previous draft is available. Backup of your latest changes is in progress."
            : "Local backup is in progress."),
        tone: "neutral",
        showReauthLink: false,
        showRetryButton: false,
        showSaveNowButton: true,
        showConflictActions: false,
        showSpinner: true,
      };
    }
    return {
      legacyStatus: "local",
      text: "Saved on this device",
      shortText: "Device",
      detail: customError || "Saved on this device — waiting to sync to cloud.",
      tone: "warn",
      showReauthLink: false,
      showRetryButton: false,
      showSaveNowButton: true,
      showConflictActions: false,
      showSpinner: false,
    };
  }

  if ((cloud === "CLEAN" || cloud === "SAVED") && localUnbacked && hasHistoricalDraft) {
    const text = "Latest version loaded — older draft couldn't be removed from storage.";
    return {
      legacyStatus: "local",
      text,
      shortText: "Cleanup",
      detail: customError || text,
      tone: "warn",
      showReauthLink: false,
      showRetryButton: true,
      showSaveNowButton: false,
      showConflictActions: false,
      showSpinner: false,
    };
  }

  if ((cloud === "CLEAN" || cloud === "SAVED") && hasHistoricalDraft) {
    const text = customError || "Latest version loaded — another draft is saved on this device.";
    return {
      legacyStatus: "local",
      text,
      shortText: "Draft saved",
      detail: text,
      tone: "warn",
      showReauthLink: false,
      showRetryButton: false,
      showSaveNowButton: false,
      showConflictActions: false,
      showSpinner: false,
    };
  }

  return {
    legacyStatus: "saved",
    text: "All changes saved",
    shortText: "Saved",
    detail: customError || "All changes saved",
    tone: "ok",
    showReauthLink: false,
    showRetryButton: false,
    showSaveNowButton: false,
    showConflictActions: false,
    showSpinner: false,
  };
}

export function canFlushDraft(
  state: Pick<DraftSyncRefs, "latest" | "saved" | "blocked">
): boolean {
  return state.latest !== state.saved && !state.blocked;
}

/**
 * Builds a Save-as-Copy payload compatible with the backward-compatible
 * POST /api/resumes `kind: "manual"` schema. Preserves tailoring context
 * (resume_kind, job_title, job_description, source_resume_id), template,
 * spacing_mode, layout, section order, hidden sections, and document content
 * while omitting resume ID, owner identity, publication state, and any stale
 * historical analysis_snapshot.
 */
export function buildConflictCopyPayload<
  TTemplate extends TailoredResume["template_id"],
>(
  draft: TailoredResume,
  requestId: string,
  resolvedTemplateId: TTemplate
) {
  const { analysis_snapshot: _droppedSnapshot, ...cleanDocument } =
    draft.tailored_content;
  void _droppedSnapshot;
  const isTailored = draft.kind === "tailored";
  return {
    kind: "manual" as const,
    request_id: requestId,
    title: `${(draft.title.trim() || "Untitled resume").slice(0, 193)} (copy)`,
    template_id: resolvedTemplateId,
    spacing_mode: draft.spacing_mode,
    resume_kind: isTailored ? ("tailored" as const) : ("manual" as const),
    ...(isTailored && draft.job_title ? { job_title: draft.job_title } : {}),
    ...(isTailored && draft.job_description
      ? { job_description: draft.job_description.slice(0, 20_000) }
      : {}),
    ...(draft.id ? { source_resume_id: draft.id } : {}),
    ...(cleanDocument.layout ? { layout: cleanDocument.layout } : {}),
    document: cleanDocument,
  };
}

export function applyDraftReload(
  _prev: DraftSyncRefs,
  resume: TailoredResume,
  cancelPendingTimer: () => void
): DraftSyncRefs {
  cancelPendingTimer();
  return {
    latest: resume,
    saved: resume,
    undoStack: [],
    redoStack: [],
    blocked: false,
    error: "",
    status: "saved",
  };
}

export function classifySaveError(failure: unknown): {
  kind: SaveErrorKind;
  retryAfterMs?: number;
} {
  if (failure instanceof ApiClientError) {
    if (failure.status === 409) return { kind: "conflict" };
    if (failure.status === 401) return { kind: "reauth" };
    if (
      failure.status === 408 ||
      failure.status === 429 ||
      failure.status >= 500
    ) {
      return { kind: "retryable", retryAfterMs: failure.retryAfterMs };
    }
    return { kind: "permanent" };
  }
  // Network/TypeError failures (e.g., fetch dropped transiently) are retryable up to MAX_AUTO_RETRIES.
  return { kind: "retryable" };
}

export function computeRetryBackoffMs(
  attempt: number,
  retryAfterMs?: number
): number {
  if (typeof retryAfterMs === "number" && Number.isFinite(retryAfterMs) && retryAfterMs >= 0) {
    return Math.min(Math.max(500, retryAfterMs), MAX_RETRY_DELAY_MS);
  }
  const exp = BASE_RETRY_DELAY_MS * Math.pow(2, Math.max(0, attempt - 1));
  return Math.min(exp, MAX_RETRY_DELAY_MS);
}

export function computeChangedAreas(
  local: TailoredResume,
  server: TailoredResume
): string[] {
  const areas: string[] = [];
  if ((local.title || "") !== (server.title || "")) areas.push("Resume title");
  if (local.template_id !== server.template_id || local.spacing_mode !== server.spacing_mode) {
    areas.push("Layout & spacing");
  }
  const lc = local.tailored_content;
  const sc = server.tailored_content;
  if (lc && sc) {
    if (JSON.stringify(lc.contact) !== JSON.stringify(sc.contact)) areas.push("Contact details");
    if ((lc.summary || "") !== (sc.summary || "")) areas.push("Professional summary");
    if (JSON.stringify(lc.experience) !== JSON.stringify(sc.experience)) areas.push("Experience");
    if (JSON.stringify(lc.projects) !== JSON.stringify(sc.projects)) areas.push("Projects");
    if (JSON.stringify(lc.skills) !== JSON.stringify(sc.skills)) areas.push("Skills");
    if (JSON.stringify(lc.education) !== JSON.stringify(sc.education)) areas.push("Education");
    if (JSON.stringify(lc.certifications) !== JSON.stringify(sc.certifications)) {
      areas.push("Certifications");
    }
    if (JSON.stringify(lc.achievements) !== JSON.stringify(sc.achievements)) {
      areas.push("Achievements");
    }
  }
  return areas.length > 0 ? areas : ["Resume content"];
}

export function buildConflictSummary(params: {
  reason: ConflictInfo["reason"];
  local: TailoredResume;
  localRevisionBase: number;
  localUpdatedAtMs?: number;
  server: TailoredResume;
  serverSnapshotAvailable?: boolean;
}): ConflictInfo {
  const {
    reason,
    local,
    localRevisionBase,
    localUpdatedAtMs,
    server,
    serverSnapshotAvailable = true,
  } = params;
  return {
    reason,
    localTitle: local.title || "Untitled resume",
    localRevisionBase,
    localUpdatedAtMs,
    serverTitle: serverSnapshotAvailable ? server.title || "Untitled resume" : "Unavailable (retry to fetch)",
    serverRevision: server.revision ?? 0,
    serverUpdatedAt: serverSnapshotAvailable ? server.updated_at ?? null : null,
    serverSnapshotAvailable,
    changedAreas: serverSnapshotAvailable
      ? computeChangedAreas(local, server)
      : ["Latest server details unavailable — retry to compare"],
  };
}

export function resolveBroadcastFetchOutcome(params: {
  fetchSeq: number;
  latestFetchSeq: number;
  generation: number;
  currentGeneration: number;
  isDirtyNow: boolean;
  fetched: TailoredResume | null;
  fallbackRevision: number;
  minRequiredRevision?: number;
  expectedResumeId?: string;
  local: TailoredResume;
  localRevisionBase: number;
}):
  | { action: "ignore" }
  | { action: "stale"; reason: "stale_revision" | "id_mismatch"; requiredRevision: number }
  | { action: "refresh"; serverResume: TailoredResume }
  | { action: "conflict"; serverResume: TailoredResume | null; conflictInfo: ConflictInfo } {
  if (
    params.generation !== params.currentGeneration ||
    params.fetchSeq < params.latestFetchSeq
  ) {
    return { action: "ignore" };
  }

  const requiredRevision = Math.max(
    params.minRequiredRevision ?? 0,
    params.fallbackRevision
  );
  const expectedId = params.expectedResumeId ?? params.local.id;

  const isIdMismatch = Boolean(params.fetched && params.fetched.id !== expectedId);
  const isStale = Boolean(
    params.fetched && !isIdMismatch && (params.fetched.revision ?? 0) < requiredRevision
  );

  if (!params.isDirtyNow) {
    if (!params.fetched) return { action: "ignore" };
    if (isIdMismatch) {
      return { action: "stale", reason: "id_mismatch", requiredRevision };
    }
    if (isStale) {
      return { action: "stale", reason: "stale_revision", requiredRevision };
    }
    return { action: "refresh", serverResume: params.fetched };
  }

  if (params.fetched && !isIdMismatch && !isStale) {
    return {
      action: "conflict",
      serverResume: params.fetched,
      conflictInfo: buildConflictSummary({
        reason: "other_tab",
        local: params.local,
        localRevisionBase: params.localRevisionBase,
        server: params.fetched,
        serverSnapshotAvailable: true,
      }),
    };
  }
  return {
    action: "conflict",
    serverResume: null,
    conflictInfo: buildConflictSummary({
      reason: "other_tab",
      local: params.local,
      localRevisionBase: params.localRevisionBase,
      server: { ...params.local, revision: requiredRevision },
      serverSnapshotAvailable: false,
    }),
  };
}

function serializeContentWithoutSnapshot(
  content: TailoredResume["tailored_content"]
): string {
  const { analysis_snapshot: _ignoredSnapshot, ...contentWithoutSnapshot } = content;
  void _ignoredSnapshot;
  return JSON.stringify(contentWithoutSnapshot);
}

/**
 * Exact content delta check for PATCH payload construction.
 * Avoids re-uploading multi-KB tailored_content when an overlapping PATCH
 * response replaced `before` with a fresh JSON.parse() object reference.
 * Ignores server-hydrated analysis_snapshot and safely returns true on
 * Postgres jsonb key reordering (never drops a real edit).
 */
export function hasTailoredContentChanged(
  nextContent: TailoredResume["tailored_content"],
  prevContent: TailoredResume["tailored_content"]
): boolean {
  if (nextContent === prevContent) return false;
  return (
    serializeContentWithoutSnapshot(nextContent) !==
    serializeContentWithoutSnapshot(prevContent)
  );
}

export function hasDiffItemsChanged(
  nextDiffItems: TailoredResume["diff_items"],
  prevDiffItems: TailoredResume["diff_items"]
): boolean {
  if (nextDiffItems === prevDiffItems) return false;
  return JSON.stringify(nextDiffItems) !== JSON.stringify(prevDiffItems);
}

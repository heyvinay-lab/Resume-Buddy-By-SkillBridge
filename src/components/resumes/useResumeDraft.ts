"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useOptionalQueryClient } from "@/components/providers/QueryProvider";
import { ApiClientError, fetchResumeById, patchResumeById } from "@/lib/api/client";
import {
  shouldAcceptResumeRevision,
  syncResumeRevisionCache,
} from "@/lib/query/cache-sync";
import {
  applyDraftReload,
  buildConflictSummary,
  canCommitConflictResolution,
  canFlushDraft,
  classifySaveError,
  computeRetryBackoffMs,
  deriveSavePresentation,
  hasDiffItemsChanged,
  hasTailoredContentChanged,
  isDraftDirtyWithInFlight,
  MAX_AUTO_RETRIES,
  resolveBroadcastFetchOutcome,
  shouldAcceptLocalAck,
  shouldAutoApplyRecoveredDraft,
  type ConflictInfo,
  type DraftSyncState,
  type SaveStatus,
  type SaveStatusPresentation,
} from "@/lib/resume/draft-controller";
import {
  deleteLocalResumeDraftBranchDetailed,
  getActiveLocalSessionFence,
  hashDraftPayload,
  isLocalSessionFenceCurrent,
  markLocalDraftSnapshotsDiscarded,
  matchesLocalDraftSnapshot,
  readCurrentLocalSessionFence,
  readLocalResumeDraftBranchesDetailed,
  saveLocalResumeDraft,
  SESSION_FENCE_CHANNEL_NAME,
  setActiveLocalSessionFence,
  subscribeLocalSessionInvalidated,
  type BranchDeleteOptions,
  type LocalResumeDraftRecord,
  type LocalSessionFence,
} from "@/lib/resume/local-drafts";
import { resolveEffectiveSpacing } from "@/lib/resume/spacing-preference";
import { safeRandomUuid } from "@/lib/uuid";
import type { TailoredResume } from "@/types/resume";

export type { ConflictInfo, DraftSyncState, SaveStatus, SaveStatusPresentation };

const AUTOSAVE_DEBOUNCE_MS = 850;
const AUTOSAVE_MAX_WAIT_MS = 3500;
const ONLINE_RECONNECT_DEBOUNCE_MS = 250;
const BROADCAST_CHANNEL_NAME = "rb-draft-sync";
const MAX_BROADCAST_STALE_RETRIES = 2;
const BROADCAST_STALE_RETRY_MS = 1500;

interface CapturedBranchDeleteSnapshot {
  key: string;
  options: BranchDeleteOptions;
}

function snapshotFromRecord(record: LocalResumeDraftRecord): CapturedBranchDeleteSnapshot {
  return {
    key: record.key,
    options: {
      expectedWriterId: record.writerId,
      expectedBaseRevision: record.baseRevision,
      expectedLocalRevision:
        typeof record.localRevision === "number" && Number.isFinite(record.localRevision)
          ? record.localRevision
          : 0,
      expectedHash: record.payloadHash,
    },
  };
}

function buildPayloadHash(resume: TailoredResume): string {
  const { analysis_snapshot: _ignoredSnapshot, ...contentWithoutSnapshot } =
    resume.tailored_content;
  void _ignoredSnapshot;
  return hashDraftPayload({
    title: resume.title.trim() || "Untitled resume",
    template_id: resume.template_id,
    spacing_mode: resume.spacing_mode,
    tailored_content: contentWithoutSnapshot,
    diff_items: resume.diff_items,
  });
}

export function useResumeDraft(
  initial: TailoredResume,
  options?: { uid?: string; onLocalRecovered?: () => void }
) {
  const queryClient = useOptionalQueryClient();
  const uid = options?.uid ?? initial.user_id;
  const onLocalRecovered = options?.onLocalRecovered;

  const initialSyncState: DraftSyncState = {
    auth: "AUTHENTICATED",
    cloud: "CLEAN",
    local: "NOT_NEEDED",
    hasHistoricalDraft: false,
  };
  const initialPresentation = deriveSavePresentation(initialSyncState);

  const [draft, setDraft] = useState(initial);
  const [status, setStatus] = useState<SaveStatus>(initialPresentation.legacyStatus);
  const [statusPresentation, setStatusPresentation] =
    useState<SaveStatusPresentation>(initialPresentation);
  const [error, setError] = useState("");
  const [conflictInfo, setConflictInfo] = useState<ConflictInfo | null>(null);
  const [conflictBranches, setConflictBranches] = useState<LocalResumeDraftRecord[]>([]);
  const [selectedBranchKey, setSelectedBranchKey] = useState<string | null>(null);
  const [history, setHistory] = useState({ canUndo: false, canRedo: false });

  // Stable unique writer ownership per mounted editor instance (survives duplicated tabs).
  const writerIdRef = useRef<string>(safeRandomUuid());
  const sessionFenceRef = useRef<LocalSessionFence | null>(getActiveLocalSessionFence());
  const sessionInvalidatedRef = useRef(false);
  const uidRef = useRef(uid);
  const resumeIdRef = useRef(initial.id);
  const editorGenerationRef = useRef(1);
  const conflictInstanceIdRef = useRef(0);
  const conflictResolveSeqRef = useRef(0);
  const activeKeepServerRef = useRef(false);
  const broadcastFetchSeqRef = useRef(0);
  const broadcastRetryTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const broadcastRetryCountRef = useRef(0);
  const highestKnownRevisionRef = useRef(initial.revision ?? 0);
  const latest = useRef(initial);
  const saved = useRef(initial);
  const savedHashRef = useRef(buildPayloadHash(initial));
  const localEditSeqRef = useRef(0);
  const undoStack = useRef<TailoredResume[]>([]);
  const redoStack = useRef<TailoredResume[]>([]);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const maxWaitTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onlineTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const retryAttemptRef = useRef(0);
  const inFlight = useRef<Promise<void> | null>(null);
  const inFlightPayloadRef = useRef<{ hash: string; revision: number; seq: number } | null>(null);
  const mounted = useRef(true);
  const blocked = useRef(false);
  const reauthBlocked = useRef(false);
  const recoveredOnceRef = useRef<string | null>(null);
  const syncStateRef = useRef<DraftSyncState>(initialSyncState);
  const errorRef = useRef("");
  const statusRef = useRef<SaveStatus>(initialPresentation.legacyStatus);
  const localSaveAttemptRef = useRef(0);
  const ownLastSavedSnapshotRef = useRef<CapturedBranchDeleteSnapshot | null>(null);
  const selectedBranchSnapshotRef = useRef<CapturedBranchDeleteSnapshot | null>(null);
  const conflictBranchesRef = useRef<LocalResumeDraftRecord[]>([]);
  const pendingUnmountFlushRef = useRef(false);
  const conflictServerResumeRef = useRef<TailoredResume | null>(null);
  const recoveredBranchRef = useRef<CapturedBranchDeleteSnapshot | null>(null);
  const pendingObsoleteCleanupRef = useRef<CapturedBranchDeleteSnapshot[]>([]);

  useEffect(() => {
    const scopeChanged = uidRef.current !== uid || resumeIdRef.current !== initial.id;
    uidRef.current = uid;
    resumeIdRef.current = initial.id;
    if (scopeChanged) {
      highestKnownRevisionRef.current = initial.revision ?? 0;
      broadcastRetryCountRef.current = 0;
      pendingObsoleteCleanupRef.current = [];
      clearTimeout(broadcastRetryTimerRef.current);
      broadcastRetryTimerRef.current = undefined;
    } else {
      highestKnownRevisionRef.current = Math.max(
        highestKnownRevisionRef.current,
        initial.revision ?? 0
      );
    }
  }, [uid, initial.id, initial.revision]);

  useEffect(() => {
    conflictBranchesRef.current = conflictBranches;
  }, [conflictBranches]);

  const applySyncState = useCallback(
    (patch: Partial<DraftSyncState>, nextError?: string) => {
      const nextState: DraftSyncState = {
        ...syncStateRef.current,
        ...patch,
      };
      syncStateRef.current = nextState;
      if (nextError !== undefined) {
        errorRef.current = nextError;
      }
      const nextPresentation = deriveSavePresentation(
        nextState,
        errorRef.current || undefined
      );
      statusRef.current = nextPresentation.legacyStatus;
      if (mounted.current) {
        setStatus(nextPresentation.legacyStatus);
        setStatusPresentation(nextPresentation);
        if (nextError !== undefined) {
          setError(nextError);
        }
      }
    },
    []
  );

  const clearTimers = useCallback(() => {
    clearTimeout(debounceTimer.current);
    clearTimeout(maxWaitTimer.current);
    clearTimeout(retryTimer.current);
    clearTimeout(onlineTimer.current);
    clearTimeout(broadcastRetryTimerRef.current);
    debounceTimer.current = undefined;
    maxWaitTimer.current = undefined;
    retryTimer.current = undefined;
    onlineTimer.current = undefined;
    broadcastRetryTimerRef.current = undefined;
  }, []);

  const syncCaches = useCallback(
    (resolved: TailoredResume) => {
      syncResumeRevisionCache(queryClient, uid, resolved);
    },
    [uid, queryClient]
  );

  const flushRef = useRef<
    ((options?: { keepalive?: boolean; forceOnUnmount?: boolean; manual?: boolean }) => Promise<void>) | null
  >(null);

  const persistLocalBackup = useCallback(
    (value: TailoredResume, payloadHash: string, baseRevision: number, dirty: boolean) => {
      if (sessionInvalidatedRef.current) {
        return;
      }
      if (!uid) {
        applySyncState({ local: "UNAVAILABLE" });
        return;
      }
      if (!sessionFenceRef.current) {
        const liveFence = getActiveLocalSessionFence();
        if (liveFence) sessionFenceRef.current = liveFence;
      }
      const capturedFence = sessionFenceRef.current ?? undefined;
      if (capturedFence && !isLocalSessionFenceCurrent(capturedFence)) {
        sessionInvalidatedRef.current = true;
        blocked.current = true;
        clearTimers();
        applySyncState(
          { local: "FAILED", cloud: "CONFLICT" },
          "Your session ended in another tab. Refresh to continue — these edits were not saved."
        );
        return;
      }
      const attemptId = ++localSaveAttemptRef.current;
      const capturedSeq = localEditSeqRef.current;
      const capturedGeneration = editorGenerationRef.current;
      const capturedWriterId = writerIdRef.current;
      const capturedKey = `${uid}:${value.id}:${capturedWriterId}`;
      applySyncState({ local: "PENDING" });

      void saveLocalResumeDraft(uid, value.id, {
        writerId: capturedWriterId,
        sessionFence: capturedFence,
        baseRevision,
        lastConfirmedRevision: saved.current.revision ?? 0,
        localRevision: capturedSeq,
        dirty,
        payloadHash,
        draft: value,
      }).then((result) => {
        if (!mounted.current) return;
        if (result.reason === "skipped_session") {
          sessionInvalidatedRef.current = true;
          blocked.current = true;
          clearTimers();
          applySyncState(
            { local: "FAILED", cloud: "CONFLICT" },
            "Your session changed or signed out. Refresh to sign in again — these edits were not saved."
          );
          return;
        }
        if (sessionInvalidatedRef.current || (capturedFence && !isLocalSessionFenceCurrent(capturedFence))) {
          return;
        }
        const ackAccepted = shouldAcceptLocalAck({
          attemptId,
          currentAttemptId: localSaveAttemptRef.current,
          seq: capturedSeq,
          currentSeq: localEditSeqRef.current,
          generation: capturedGeneration,
          currentGeneration: editorGenerationRef.current,
          payloadHash,
          currentHash: buildPayloadHash(latest.current),
        });
        if (!ackAccepted) return;

        const stillDirty = isDraftDirtyWithInFlight({
          nextHash: buildPayloadHash(latest.current),
          savedHash: savedHashRef.current,
          inFlightHash: inFlightPayloadRef.current?.hash ?? null,
        });

        if (result.ok) {
          const snapshotOptions: BranchDeleteOptions = {
            expectedWriterId: capturedWriterId,
            expectedBaseRevision: baseRevision,
            expectedLocalRevision: capturedSeq,
            expectedHash: payloadHash,
          };
          if (!stillDirty) {
            // Cloud PATCH for this exact draft already succeeded while IDB put was in flight;
            // clean up the exact snapshot atomically so no stale dirty branch remains on IDB.
            ownLastSavedSnapshotRef.current = null;
            void deleteLocalResumeDraftBranchDetailed(uid, value.id, capturedKey, {
              ...snapshotOptions,
              maxBaseRevision: saved.current.revision ?? 0,
              sessionFence: capturedFence,
            });
            applySyncState({ local: "NOT_NEEDED" });
            return;
          }
          ownLastSavedSnapshotRef.current = {
            key: capturedKey,
            options: snapshotOptions,
          };
          // Only mutate local durability — never clobber auth REAUTH_REQUIRED or CONFLICT.
          applySyncState({ local: "DURABLE" });
          return;
        }

        if (result.reason === "skipped_stale") {
          applySyncState(
            { local: "FAILED" },
            syncStateRef.current.auth === "REAUTH_REQUIRED"
              ? ""
              : "Newer local draft version exists in this tab. Review or save a copy."
          );
          if (
            !blocked.current &&
            syncStateRef.current.auth === "AUTHENTICATED" &&
            syncStateRef.current.cloud !== "CONFLICT"
          ) {
            blocked.current = true;
            conflictInstanceIdRef.current += 1;
            applySyncState({ cloud: "CONFLICT" });
          }
          return;
        }

        const nextLocal = result.reason === "unavailable" ? "UNAVAILABLE" : "FAILED";
        const detail =
          result.reason === "quota"
            ? syncStateRef.current.auth === "REAUTH_REQUIRED"
              ? "Sign in again to sync. Browser storage is full — changes are not backed up. Keep this page open."
              : "Browser storage is full — changes are not backed up. Keep this page open."
            : result.reason === "unavailable"
              ? syncStateRef.current.auth === "REAUTH_REQUIRED"
                ? "Sign in again to sync. Local browser storage is unavailable — changes are not backed up. Keep this page open."
                : "Local browser storage is unavailable — changes are not backed up. Keep this page open."
              : syncStateRef.current.auth === "REAUTH_REQUIRED"
                ? "Sign in again to sync. Local browser backup failed — changes are not backed up. Keep this page open."
                : "Local browser backup failed — changes are not backed up. Keep this page open.";

        // Update ONLY local dimension so REAUTH_REQUIRED and CONFLICT actions stay visible!
        applySyncState({ local: nextLocal }, detail);
      });
    },
    [uid, applySyncState, clearTimers]
  );

  const flush = useCallback(
    async (options?: { keepalive?: boolean; forceOnUnmount?: boolean; manual?: boolean }) => {
      clearTimers();

      const capturedFlushFence = sessionFenceRef.current ?? undefined;
      if (
        sessionInvalidatedRef.current ||
        (capturedFlushFence && !isLocalSessionFenceCurrent(capturedFlushFence))
      ) {
        sessionInvalidatedRef.current = true;
        blocked.current = true;
        return;
      }

      if (options?.manual && reauthBlocked.current) {
        reauthBlocked.current = false;
        if (syncStateRef.current.cloud !== "CONFLICT") {
          blocked.current = false;
        }
        retryAttemptRef.current = 0;
        applySyncState({ auth: "AUTHENTICATED" }, "");
      }

      if (inFlight.current) {
        if (options?.forceOnUnmount) {
          pendingUnmountFlushRef.current = true;
        }
        return inFlight.current;
      }

      if (options?.manual) {
        retryAttemptRef.current = 0;
      }

      const isKeepalive = Boolean(options?.keepalive);
      const forceOnUnmount = Boolean(options?.forceOnUnmount);

      const latestHash = buildPayloadHash(latest.current);
      const dirtyNow = isDraftDirtyWithInFlight({
        nextHash: latestHash,
        savedHash: savedHashRef.current,
        inFlightHash: inFlightPayloadRef.current?.hash ?? null,
      });

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        if (mounted.current && dirtyNow) {
          applySyncState({ cloud: "OFFLINE" });
        }
        return;
      }

      if (
        !dirtyNow &&
        uid &&
        pendingObsoleteCleanupRef.current.length > 0 &&
        syncStateRef.current.cloud !== "CONFLICT" &&
        !blocked.current
      ) {
        const remaining: CapturedBranchDeleteSnapshot[] = [];
        let sawUnavailable = false;
        const cleanupMaxRev = Math.max(
          highestKnownRevisionRef.current,
          saved.current.revision ?? 0
        );
        for (const target of pendingObsoleteCleanupRef.current) {
          const res = await deleteLocalResumeDraftBranchDetailed(
            uid,
            latest.current.id,
            target.key,
            {
              ...target.options,
              maxBaseRevision: cleanupMaxRev,
              sessionFence: capturedFlushFence,
            }
          );
          if (
            !mounted.current ||
            sessionInvalidatedRef.current ||
            (capturedFlushFence && !isLocalSessionFenceCurrent(capturedFlushFence)) ||
            uidRef.current !== uid ||
            resumeIdRef.current !== latest.current.id
          ) {
            return;
          }
          if (res.status === "skipped_session") {
            sessionInvalidatedRef.current = true;
            blocked.current = true;
            return;
          }
          if (res.status === "unavailable") {
            sawUnavailable = true;
            remaining.push(target);
          } else if (res.status === "error") {
            remaining.push(target);
          }
        }
        pendingObsoleteCleanupRef.current = remaining;
        if (remaining.length > 0) {
          applySyncState(
            {
              cloud: "CLEAN",
              local: sawUnavailable ? "UNAVAILABLE" : "FAILED",
              hasHistoricalDraft: true,
            },
            "Latest version loaded — older draft couldn't be removed from browser storage. Retry when storage is available."
          );
          return;
        }
        applySyncState({ cloud: "CLEAN", local: "NOT_NEEDED", hasHistoricalDraft: false }, "");
        return;
      }

      if (
        !canFlushDraft({
          latest: latest.current,
          saved: saved.current,
          blocked: blocked.current,
        })
      ) {
        if (mounted.current && reauthBlocked.current) {
          applySyncState(
            {
              auth: "REAUTH_REQUIRED",
              cloud: syncStateRef.current.cloud === "CONFLICT" ? "CONFLICT" : "FAILED",
            },
            ""
          );
        }
        return;
      }

      if (!dirtyNow) {
        saved.current = latest.current;
        retryAttemptRef.current = 0;
        applySyncState({ cloud: "CLEAN", local: "NOT_NEEDED", hasHistoricalDraft: false }, "");
        const ownSnap = ownLastSavedSnapshotRef.current;
        if (uid && ownSnap && ownSnap.options.expectedHash === latestHash) {
          ownLastSavedSnapshotRef.current = null;
          void deleteLocalResumeDraftBranchDetailed(uid, latest.current.id, ownSnap.key, {
            ...ownSnap.options,
            maxBaseRevision: latest.current.revision ?? 0,
          });
        }
        return;
      }

      const job = async () => {
        if (mounted.current) {
          applySyncState({ cloud: "SAVING" }, "");
        }

        while (
          (mounted.current || forceOnUnmount || pendingUnmountFlushRef.current) &&
          !blocked.current &&
          buildPayloadHash(latest.current) !== savedHashRef.current
        ) {
          const useKeepalive = isKeepalive || pendingUnmountFlushRef.current;
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            if (mounted.current) {
              applySyncState({ cloud: "OFFLINE" });
            }
            return;
          }

          const snapshot = latest.current;
          const snapshotHash = buildPayloadHash(snapshot);
          const before = saved.current;
          inFlightPayloadRef.current = {
            hash: snapshotHash,
            revision: before.revision ?? 0,
            seq: localEditSeqRef.current,
          };

          try {
            const tailoredContentChanged = hasTailoredContentChanged(
              snapshot.tailored_content,
              before.tailored_content
            );
            const diffItemsChanged = hasDiffItemsChanged(
              snapshot.diff_items,
              before.diff_items
            );
            const response = await patchResumeById(
              snapshot.id,
              {
                revision: before.revision ?? 0,
                title: snapshot.title.trim() || "Untitled resume",
                template_id: snapshot.template_id,
                spacing_mode: snapshot.spacing_mode,
                ...(tailoredContentChanged
                  ? { tailored_content: snapshot.tailored_content }
                  : {}),
                ...(diffItemsChanged
                  ? { diff_items: snapshot.diff_items }
                  : {}),
              },
              undefined,
              useKeepalive ? { keepalive: true } : undefined
            );

            inFlightPayloadRef.current = null;
            if (
              sessionInvalidatedRef.current ||
              (capturedFlushFence && !isLocalSessionFenceCurrent(capturedFlushFence))
            ) {
              return;
            }
            retryAttemptRef.current = 0;
            const resolved = resolveEffectiveSpacing(response.resume);
            highestKnownRevisionRef.current = Math.max(
              highestKnownRevisionRef.current,
              resolved.revision ?? 0
            );
            syncCaches(resolved);

            // Guard against out-of-order stale responses overwriting a newer revision
            if (!shouldAcceptResumeRevision(saved.current, resolved)) {
              if (forceOnUnmount || pendingUnmountFlushRef.current) break;
              continue;
            }

            saved.current = resolved;
            savedHashRef.current = snapshotHash;

            const hasNewerEdits =
              buildPayloadHash(latest.current) !== snapshotHash;

            if (!hasNewerEdits) {
              latest.current = resolved;
              if (uid) {
                const ownSnap = ownLastSavedSnapshotRef.current;
                if (ownSnap && ownSnap.options.expectedHash === snapshotHash) {
                  ownLastSavedSnapshotRef.current = null;
                  void deleteLocalResumeDraftBranchDetailed(uid, resolved.id, ownSnap.key, {
                    ...ownSnap.options,
                    maxBaseRevision: resolved.revision ?? 0,
                    sessionFence: capturedFlushFence,
                  });
                }
                const recovered = recoveredBranchRef.current;
                if (recovered && recovered.options.expectedHash === snapshotHash) {
                  recoveredBranchRef.current = null;
                  void deleteLocalResumeDraftBranchDetailed(uid, resolved.id, recovered.key, {
                    ...recovered.options,
                    maxBaseRevision: resolved.revision ?? 0,
                    sessionFence: capturedFlushFence,
                  });
                }
              }
              if (mounted.current) {
                setDraft(resolved);
                applySyncState(
                  {
                    auth: "AUTHENTICATED",
                    cloud: "SAVED",
                    local: "NOT_NEEDED",
                    hasHistoricalDraft: false,
                  },
                  ""
                );
              }
            } else {
              // Rebase unsynced local delta (including Undo-to-A during in-flight PATCH B!)
              // onto confirmed server revision and re-persist under this writer's branch.
              const rebased: TailoredResume = {
                ...latest.current,
                revision: resolved.revision,
              };
              latest.current = rebased;
              if (uid) {
                const rebasedHash = buildPayloadHash(rebased);
                persistLocalBackup(rebased, rebasedHash, resolved.revision ?? 0, true);
              }
            }

            if (!mounted.current) {
              if (!hasNewerEdits) break;
              if (pendingUnmountFlushRef.current) continue;
              return;
            }

            if (typeof BroadcastChannel !== "undefined") {
              try {
                const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
                channel.postMessage({
                  uid,
                  resumeId: resolved.id,
                  revision: resolved.revision,
                });
                channel.close();
              } catch {
                // Ignore BroadcastChannel restriction.
              }
            }
          } catch (failure) {
            inFlightPayloadRef.current = null;
            if (
              !mounted.current ||
              sessionInvalidatedRef.current ||
              (capturedFlushFence && !isLocalSessionFenceCurrent(capturedFlushFence))
            ) {
              return;
            }
            if (typeof navigator !== "undefined" && !navigator.onLine) {
              applySyncState({ cloud: "OFFLINE" }, "");
              return;
            }

            const { kind, retryAfterMs } = classifySaveError(failure);

            if (kind === "conflict") {
              blocked.current = true;
              conflictInstanceIdRef.current += 1;
              applySyncState(
                { cloud: "CONFLICT" },
                "Newer version available. Review differences, keep the latest saved version, or save your edits as a copy."
              );
              const capturedGen = editorGenerationRef.current;
              const capturedConflictId = conflictInstanceIdRef.current;
              void fetchResumeById(snapshot.id)
                .then((fresh) => {
                  if (
                    !mounted.current ||
                    editorGenerationRef.current !== capturedGen ||
                    conflictInstanceIdRef.current !== capturedConflictId
                  ) {
                    return;
                  }
                  const serverLatest = resolveEffectiveSpacing(fresh.resume);
                  if (
                    serverLatest.id !== snapshot.id ||
                    (serverLatest.revision ?? 0) < highestKnownRevisionRef.current
                  ) {
                    return;
                  }
                  highestKnownRevisionRef.current = Math.max(
                    highestKnownRevisionRef.current,
                    serverLatest.revision ?? 0
                  );
                  conflictServerResumeRef.current = serverLatest;
                  setConflictInfo(
                    buildConflictSummary({
                      reason: "server_conflict",
                      local: latest.current,
                      localRevisionBase: before.revision ?? 0,
                      server: serverLatest,
                      serverSnapshotAvailable: true,
                    })
                  );
                })
                .catch(() => {
                  if (
                    !mounted.current ||
                    editorGenerationRef.current !== capturedGen ||
                    conflictInstanceIdRef.current !== capturedConflictId
                  ) {
                    return;
                  }
                  setConflictInfo(
                    buildConflictSummary({
                      reason: "server_conflict",
                      local: latest.current,
                      localRevisionBase: before.revision ?? 0,
                      server: before,
                      serverSnapshotAvailable: false,
                    })
                  );
                });
              return;
            }

            if (kind === "reauth") {
              blocked.current = true;
              reauthBlocked.current = true;
              applySyncState({ auth: "REAUTH_REQUIRED", cloud: "FAILED" }, "");
              return;
            }

            const details =
              failure instanceof ApiClientError && Array.isArray(failure.details)
                ? (failure.details as Array<{ path?: string; message?: string }>)[0]
                : null;

            if (kind === "retryable" && retryAttemptRef.current < MAX_AUTO_RETRIES) {
              const nextAttempt = retryAttemptRef.current + 1;
              retryAttemptRef.current = nextAttempt;
              const delayMs = computeRetryBackoffMs(nextAttempt, retryAfterMs);
              applySyncState(
                { cloud: "RETRYING" },
                `Connection interrupted — reconnecting (attempt ${nextAttempt} of ${MAX_AUTO_RETRIES})…`
              );
              retryTimer.current = setTimeout(() => {
                retryTimer.current = undefined;
                if (mounted.current && !blocked.current) {
                  void flushRef.current?.();
                }
              }, delayMs);
              return;
            }

            const nextErr = details?.message
              ? `${details.path ?? "field"}: ${details.message}`
              : failure instanceof ApiClientError
                ? failure.message
                : "";
            applySyncState({ cloud: "FAILED" }, nextErr);
            return;
          }
          if (forceOnUnmount && buildPayloadHash(latest.current) === savedHashRef.current) break;
        }

        if (mounted.current && !blocked.current) {
          const stillDirty = isDraftDirtyWithInFlight({
            nextHash: buildPayloadHash(latest.current),
            savedHash: savedHashRef.current,
            inFlightHash: inFlightPayloadRef.current?.hash ?? null,
          });
          if (!stillDirty) {
            applySyncState(
              { cloud: "SAVED", local: "NOT_NEEDED", hasHistoricalDraft: false },
              ""
            );
          } else {
            applySyncState({
              cloud: typeof navigator !== "undefined" && !navigator.onLine ? "OFFLINE" : "DIRTY",
            });
          }
        }
      };

      inFlight.current = job().finally(() => {
        inFlight.current = null;
        inFlightPayloadRef.current = null;
        pendingUnmountFlushRef.current = false;
      });
      return inFlight.current;
    },
    [applySyncState, clearTimers, persistLocalBackup, syncCaches, uid]
  );

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const queue = useCallback(
    (value: TailoredResume) => {
      if (sessionInvalidatedRef.current) {
        return;
      }
      localEditSeqRef.current += 1;
      latest.current = value;
      setHistory({
        canUndo: undoStack.current.length > 0,
        canRedo: redoStack.current.length > 0,
      });
      setDraft(value);

      const nextHash = buildPayloadHash(value);
      const inFlightHash = inFlightPayloadRef.current?.hash ?? null;
      const isDirty = isDraftDirtyWithInFlight({
        nextHash,
        savedHash: savedHashRef.current,
        inFlightHash,
      });
      const hasIncompatibleInFlight = inFlightHash !== null && inFlightHash !== nextHash;

      if (blocked.current) {
        if (uid) {
          persistLocalBackup(value, nextHash, saved.current.revision ?? 0, isDirty);
        } else {
          applySyncState({ local: "UNAVAILABLE" });
        }
        return;
      }

      if (!isDirty) {
        clearTimers();
        retryAttemptRef.current = 0;
        const ownSnap = ownLastSavedSnapshotRef.current;
        if (uid && ownSnap) {
          ownLastSavedSnapshotRef.current = null;
          void deleteLocalResumeDraftBranchDetailed(uid, value.id, ownSnap.key, {
            ...ownSnap.options,
            maxBaseRevision: saved.current.revision ?? 0,
            sessionFence: sessionFenceRef.current ?? undefined,
          });
        }
        applySyncState({ cloud: "CLEAN", local: "NOT_NEEDED" }, "");
        return;
      }

      const offline = typeof navigator !== "undefined" && !navigator.onLine;

      if (uid) {
        persistLocalBackup(value, nextHash, saved.current.revision ?? 0, true);
      } else {
        applySyncState(
          { cloud: offline ? "OFFLINE" : "DIRTY", local: "UNAVAILABLE" },
          offline
            ? "Offline — local browser storage requires an active session."
            : "Local browser storage requires an active session."
        );
      }

      if (hasIncompatibleInFlight) {
        if (offline) {
          applySyncState({ cloud: "OFFLINE" });
        } else if (uid) {
          applySyncState({ cloud: "SAVING" });
        }
        return;
      }

      if (offline) {
        clearTimers();
        applySyncState({ cloud: "OFFLINE" });
        return;
      }

      if (uid) {
        applySyncState({ cloud: "DIRTY" });
      }

      clearTimeout(debounceTimer.current);
      clearTimeout(retryTimer.current);
      debounceTimer.current = setTimeout(() => void flush(), AUTOSAVE_DEBOUNCE_MS);
      if (!maxWaitTimer.current) {
        maxWaitTimer.current = setTimeout(() => void flush(), AUTOSAVE_MAX_WAIT_MS);
      }
    },
    [uid, applySyncState, clearTimers, flush, persistLocalBackup]
  );

  const change = useCallback(
    (patch: Partial<TailoredResume>) => {
      undoStack.current = [...undoStack.current.slice(-49), latest.current];
      redoStack.current = [];
      queue({ ...latest.current, ...patch });
    },
    [queue]
  );

  const reload = useCallback(
    (resume: TailoredResume, reloadOptions?: { skipLocalDelete?: boolean }) => {
      editorGenerationRef.current += 1;
      conflictInstanceIdRef.current += 1;
      broadcastRetryCountRef.current = 0;
      const next = applyDraftReload(
        {
          latest: latest.current,
          saved: saved.current,
          undoStack: undoStack.current,
          redoStack: redoStack.current,
          blocked: blocked.current,
          error,
          status,
        },
        resume,
        clearTimers
      );
      latest.current = next.latest;
      saved.current = next.saved;
      savedHashRef.current = buildPayloadHash(next.saved);
      highestKnownRevisionRef.current = Math.max(
        highestKnownRevisionRef.current,
        next.saved.revision ?? 0
      );
      inFlightPayloadRef.current = null;
      undoStack.current = next.undoStack;
      redoStack.current = next.redoStack;
      blocked.current = next.blocked;
      reauthBlocked.current = false;
      retryAttemptRef.current = 0;
      conflictServerResumeRef.current = null;
      selectedBranchSnapshotRef.current = null;
      pendingUnmountFlushRef.current = false;
      recoveredBranchRef.current = null;
      setConflictInfo(null);
      setConflictBranches([]);
      setSelectedBranchKey(null);
      setDraft(next.latest);
      applySyncState(
        {
          auth: "AUTHENTICATED",
          cloud: "CLEAN",
          local: "NOT_NEEDED",
          hasHistoricalDraft: false,
        },
        ""
      );
      setHistory({ canUndo: false, canRedo: false });
      syncCaches(next.saved);
      const ownSnap = ownLastSavedSnapshotRef.current;
      ownLastSavedSnapshotRef.current = null;
      if (uid && !reloadOptions?.skipLocalDelete && ownSnap) {
        void deleteLocalResumeDraftBranchDetailed(uid, next.saved.id, ownSnap.key, {
          ...ownSnap.options,
          maxBaseRevision: next.saved.revision ?? 0,
          sessionFence: sessionFenceRef.current ?? undefined,
        });
      }
    },
    [applySyncState, error, status, clearTimers, syncCaches, uid]
  );

  const selectConflictBranch = useCallback(
    (branchKey: string) => {
      const target = conflictBranchesRef.current.find((b) => b.key === branchKey);
      if (!target) return;
      const resolvedBranch = resolveEffectiveSpacing(target.draft);
      setSelectedBranchKey(target.key);
      selectedBranchSnapshotRef.current = snapshotFromRecord(target);
      latest.current = resolvedBranch;
      setDraft(resolvedBranch);
      const serverRev = conflictServerResumeRef.current ?? saved.current;
      setConflictInfo(
        buildConflictSummary({
          reason:
            target.baseRevision !== (serverRev.revision ?? 0)
              ? "offline_stale_base"
              : "other_tab",
          local: resolvedBranch,
          localRevisionBase: target.baseRevision,
          localUpdatedAtMs: target.updatedAtMs,
          server: serverRev,
          serverSnapshotAvailable: Boolean(conflictServerResumeRef.current),
        })
      );
    },
    []
  );

  const keepServerVersion = useCallback(
    async (branchKeyToDiscard?: string): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (activeKeepServerRef.current) {
        return {
          ok: false,
          error: "Already loading the latest saved version. Please wait.",
        };
      }
      activeKeepServerRef.current = true;
      const resolveSeq = ++conflictResolveSeqRef.current;
      const capturedUid = uidRef.current;
      const capturedFence = sessionFenceRef.current ?? undefined;
      const expectedId = resumeIdRef.current;
      const capturedGeneration = editorGenerationRef.current;
      const capturedConflictId = conflictInstanceIdRef.current;
      const seqBeforeFetch = localEditSeqRef.current;

      highestKnownRevisionRef.current = Math.max(
        highestKnownRevisionRef.current,
        conflictServerResumeRef.current?.revision ?? 0,
        saved.current.revision ?? 0
      );

      // Capture exact immutable branch snapshots BEFORE any async work.
      const deleteTargets = new Map<string, CapturedBranchDeleteSnapshot>();
      const explicitBranch = branchKeyToDiscard
        ? conflictBranchesRef.current.find((b) => b.key === branchKeyToDiscard)
        : undefined;
      if (explicitBranch) {
        deleteTargets.set(explicitBranch.key, snapshotFromRecord(explicitBranch));
      } else if (
        selectedBranchSnapshotRef.current &&
        (!branchKeyToDiscard || selectedBranchSnapshotRef.current.key === branchKeyToDiscard)
      ) {
        deleteTargets.set(selectedBranchSnapshotRef.current.key, selectedBranchSnapshotRef.current);
      } else if (
        recoveredBranchRef.current &&
        (!branchKeyToDiscard || recoveredBranchRef.current.key === branchKeyToDiscard)
      ) {
        deleteTargets.set(recoveredBranchRef.current.key, recoveredBranchRef.current);
      }
      if (ownLastSavedSnapshotRef.current) {
        deleteTargets.set(
          ownLastSavedSnapshotRef.current.key,
          ownLastSavedSnapshotRef.current
        );
      }

      const isCurrentScope = () =>
        mounted.current &&
        !sessionInvalidatedRef.current &&
        (!capturedFence || isLocalSessionFenceCurrent(capturedFence)) &&
        uidRef.current === capturedUid &&
        resumeIdRef.current === expectedId &&
        editorGenerationRef.current === capturedGeneration;

      const isCurrentAttempt = () =>
        isCurrentScope() &&
        resolveSeq === conflictResolveSeqRef.current &&
        conflictInstanceIdRef.current === capturedConflictId;

      const formatDurabilityNotice = (params: {
        currentDurable: boolean;
        earlierDurable: boolean;
      }) => {
        if (params.currentDurable) {
          return "Your local draft was preserved.";
        }
        if (params.earlierDurable) {
          return "An earlier draft is saved on this device. Your latest changes are not backed up yet.";
        }
        return "Your latest changes are only in this tab. Keep this tab open and retry saving before leaving.";
      };

      const checkCommitGate = (fetched: TailoredResume) => {
        const liveMinRevision = Math.max(
          highestKnownRevisionRef.current,
          conflictServerResumeRef.current?.revision ?? 0,
          saved.current.revision ?? 0
        );
        return {
          liveMinRevision,
          decision: canCommitConflictResolution({
            mounted: mounted.current,
            resolveSeq,
            currentResolveSeq: conflictResolveSeqRef.current,
            capturedUid,
            currentUid: uidRef.current,
            expectedResumeId: expectedId,
            currentResumeId: resumeIdRef.current,
            capturedGeneration,
            currentGeneration: editorGenerationRef.current,
            capturedConflictId,
            currentConflictId: conflictInstanceIdRef.current,
            seqBeforeFetch,
            currentSeq: localEditSeqRef.current,
            currentMinRevision: liveMinRevision,
            fetched,
          }),
        };
      };

      try {
        // Retry path for post-commit obsolete cleanup that previously failed due to storage error/unavailable.
        if (
          capturedUid &&
          pendingObsoleteCleanupRef.current.length > 0 &&
          syncStateRef.current.cloud !== "CONFLICT"
        ) {
          const remaining: CapturedBranchDeleteSnapshot[] = [];
          let sawUnavailable = false;
          let sawError = false;
          const cleanupMaxRev = Math.max(
            highestKnownRevisionRef.current,
            saved.current.revision ?? 0
          );
          for (const target of pendingObsoleteCleanupRef.current) {
            const res = await deleteLocalResumeDraftBranchDetailed(
              capturedUid,
              expectedId,
              target.key,
              {
                ...target.options,
                maxBaseRevision: cleanupMaxRev,
                sessionFence: capturedFence,
              }
            );
            if (!isCurrentScope()) {
              return { ok: false, error: "Session or resume changed before cleanup finished." };
            }
            if (res.status === "skipped_session") {
              sessionInvalidatedRef.current = true;
              blocked.current = true;
              return { ok: false, error: "Your session changed or signed out. Refresh to sign in again." };
            }
            if (res.status === "unavailable") {
              sawUnavailable = true;
              remaining.push(target);
            } else if (res.status === "error") {
              sawError = true;
              remaining.push(target);
            }
          }
          pendingObsoleteCleanupRef.current = remaining;
          if (sawUnavailable || sawError) {
            applySyncState(
              { local: sawUnavailable ? "UNAVAILABLE" : "FAILED", hasHistoricalDraft: true },
              "Latest version loaded — older draft couldn't be removed from browser storage. Retry when storage is available."
            );
            return {
              ok: false,
              error:
                "Latest version is loaded, but browser storage could not remove the old draft copy. Retry when storage is available.",
            };
          }
          applySyncState({ local: "NOT_NEEDED", hasHistoricalDraft: false }, "");
          return { ok: true };
        }

        const fresh = await fetchResumeById(expectedId);
        const resolvedFresh = resolveEffectiveSpacing(fresh.resume);
        const initialGate = checkCommitGate(resolvedFresh);

        if (!initialGate.decision.ok) {
          if (initialGate.decision.reason === "superseded") {
            return {
              ok: false,
              error: "Conflict resolution was superseded by a newer update or session change.",
            };
          }
          const isCurrentDurable = syncStateRef.current.local === "DURABLE";
          const hasEarlier = Boolean(syncStateRef.current.hasHistoricalDraft);
          if (initialGate.decision.reason === "edited_during_fetch") {
            if ((resolvedFresh.revision ?? 0) >= initialGate.liveMinRevision) {
              highestKnownRevisionRef.current = Math.max(
                highestKnownRevisionRef.current,
                resolvedFresh.revision ?? 0
              );
              conflictServerResumeRef.current = resolvedFresh;
              setConflictInfo(
                buildConflictSummary({
                  reason: "server_conflict",
                  local: latest.current,
                  localRevisionBase: saved.current.revision ?? 0,
                  server: resolvedFresh,
                  serverSnapshotAvailable: true,
                })
              );
            }
            return {
              ok: false,
              error: `You edited this draft while loading the latest version. Review the updated changes before discarding. ${formatDurabilityNotice({ currentDurable: isCurrentDurable, earlierDurable: hasEarlier })}`,
            };
          }
          if (initialGate.decision.reason === "stale_revision") {
            return {
              ok: false,
              error: `A newer saved version is available (server returned an older revision; newer revision required). Review the latest version before continuing. ${formatDurabilityNotice({ currentDurable: isCurrentDurable, earlierDurable: hasEarlier })}`,
            };
          }
          return {
            ok: false,
            error: `Received unexpected resume data from the server. ${formatDurabilityNotice({ currentDurable: isCurrentDurable, earlierDurable: hasEarlier })}`,
          };
        }

        highestKnownRevisionRef.current = Math.max(
          highestKnownRevisionRef.current,
          resolvedFresh.revision ?? 0
        );

        // OPTION A (Non-Destructive Recovery):
        // Never delete the only durable recovery copy before resolution commits!
        // First inspect IndexedDB read-only to confirm target snapshots are unmodified
        // and storage is reachable. Any staleness, edit, or error aborts with 0 deletes.
        const pendingTargets = Array.from(deleteTargets.values());
        if (capturedUid && pendingTargets.length > 0) {
          const readOutcome = await readLocalResumeDraftBranchesDetailed(
            capturedUid,
            expectedId,
            capturedFence
          );
          const midGate = checkCommitGate(resolvedFresh);

          if (!midGate.decision.ok) {
            if (isCurrentScope()) {
              const currentHash = buildPayloadHash(latest.current);
              const dirtyRows =
                readOutcome.status === "ok"
                  ? readOutcome.branches.filter((b) => b.dirty)
                  : [];
              const currentConfirmedDurable =
                readOutcome.status === "ok" &&
                localEditSeqRef.current === seqBeforeFetch &&
                dirtyRows.some((b) => b.payloadHash === currentHash || pendingTargets.some((t) => t.key === b.key && t.options.expectedHash === b.payloadHash));
              const earlierConfirmedDurable = dirtyRows.length > 0;
              const nextLocal =
                currentConfirmedDurable
                  ? "DURABLE"
                  : readOutcome.status === "unavailable"
                    ? "UNAVAILABLE"
                    : "FAILED";
              const durabilityText = formatDurabilityNotice({
                currentDurable: currentConfirmedDurable,
                earlierDurable: earlierConfirmedDurable,
              });
              const statusMsg =
                midGate.decision.reason === "stale_revision"
                  ? `A newer saved version is available (server returned an older revision; newer revision required). Review the latest version before continuing. ${durabilityText}`
                  : midGate.decision.reason === "edited_during_fetch"
                    ? `You edited this draft during conflict review. ${durabilityText}`
                    : `Conflict resolution was superseded before applying. ${durabilityText}`;
              applySyncState(
                {
                  cloud: "CONFLICT",
                  local: nextLocal,
                  hasHistoricalDraft: earlierConfirmedDurable,
                },
                statusMsg
              );
              return { ok: false, error: statusMsg };
            }
            return {
              ok: false,
              error: "Conflict resolution was superseded before applying.",
            };
          }

          if (readOutcome.status !== "ok") {
            if (isCurrentAttempt()) {
              applySyncState(
                {
                  local: readOutcome.status === "unavailable" ? "UNAVAILABLE" : "FAILED",
                  cloud: "CONFLICT",
                },
                "Your latest changes are only in this tab. Keep this tab open and retry saving before leaving."
              );
            }
            return {
              ok: false,
              error:
                "Local browser storage could not verify your draft. Your latest changes are only in this tab. Keep this tab open and retry when storage is available.",
            };
          }

          // Check whether any targeted recovery snapshot changed concurrently (including higher localRevision with identical content).
          const byKey = new Map(readOutcome.branches.map((b) => [b.key, b]));
          let sawModified = false;
          for (const target of pendingTargets) {
            const existing = byKey.get(target.key);
            if (
              existing &&
              !matchesLocalDraftSnapshot(existing, capturedUid, expectedId, {
                ...target.options,
                maxBaseRevision: resolvedFresh.revision ?? 0,
              })
            ) {
              sawModified = true;
              break;
            }
          }

          if (sawModified) {
            if (isCurrentAttempt()) {
              const dirtyRemaining = readOutcome.branches.filter((b) => b.dirty);
              conflictServerResumeRef.current = resolvedFresh;
              if (dirtyRemaining.length > 0) {
                setConflictBranches(dirtyRemaining);
                setSelectedBranchKey(dirtyRemaining[0].key);
                selectedBranchSnapshotRef.current = snapshotFromRecord(dirtyRemaining[0]);
                setConflictInfo(
                  buildConflictSummary({
                    reason: "other_tab",
                    local: latest.current,
                    localRevisionBase: dirtyRemaining[0].baseRevision,
                    localUpdatedAtMs: dirtyRemaining[0].updatedAtMs,
                    server: resolvedFresh,
                    serverSnapshotAvailable: true,
                  })
                );
              }
              applySyncState({
                cloud: "CONFLICT",
                hasHistoricalDraft: dirtyRemaining.length > 0,
              });
            }
            return {
              ok: false,
              error:
                "A newer draft update was written during recovery and was kept intact. Review the updated drafts before discarding.",
            };
          }
        }

        // Final synchronous commit validation BEFORE mutating editor state or touching IDB.
        const finalGate = checkCommitGate(resolvedFresh);
        if (!finalGate.decision.ok) {
          const isCurrentDurable = syncStateRef.current.local === "DURABLE";
          const hasEarlier = Boolean(syncStateRef.current.hasHistoricalDraft);
          const durabilityText = formatDurabilityNotice({
            currentDurable: isCurrentDurable,
            earlierDurable: hasEarlier,
          });
          if (isCurrentScope()) {
            applySyncState({
              cloud: "CONFLICT",
              hasHistoricalDraft: hasEarlier || conflictBranchesRef.current.length > 0,
            });
          }
          return {
            ok: false,
            error:
              finalGate.decision.reason === "stale_revision"
                ? `A newer saved version is available (server returned an older revision; newer revision required). Review the latest version before continuing. ${durabilityText}`
                : `Conflict resolution was superseded before commit. ${durabilityText}`,
          };
        }

        // Persist durable exact-snapshot discard decision BEFORE committing reload or deleting.
        // If persisting the discard decision fails (e.g. QuotaExceededError / AbortError / unavailable),
        // abort safely without claiming completion or deleting the only durable copy.
        let markedTargets: CapturedBranchDeleteSnapshot[] = [];
        if (capturedUid && pendingTargets.length > 0) {
          const markResult = await markLocalDraftSnapshotsDiscarded(
            capturedUid,
            expectedId,
            pendingTargets,
            resolvedFresh.revision ?? 0,
            () => checkCommitGate(resolvedFresh).decision.ok,
            capturedFence
          );

          if (markResult.status === "skipped_session") {
            sessionInvalidatedRef.current = true;
            blocked.current = true;
            clearTimers();
            return {
              ok: false,
              error: "Your session changed or signed out. Refresh to sign in again.",
            };
          }

          if (markResult.status === "aborted_superseded") {
            const postAbortGate = checkCommitGate(resolvedFresh);
            const isCurrentDurable = syncStateRef.current.local === "DURABLE";
            const hasEarlier = Boolean(syncStateRef.current.hasHistoricalDraft);
            const durabilityText = formatDurabilityNotice({
              currentDurable: isCurrentDurable,
              earlierDurable: hasEarlier,
            });
            if (isCurrentScope()) {
              applySyncState({
                cloud: "CONFLICT",
                hasHistoricalDraft: hasEarlier || conflictBranchesRef.current.length > 0,
              });
            }
            const postAbortReason = postAbortGate.decision.ok
              ? null
              : postAbortGate.decision.reason;
            return {
              ok: false,
              error:
                postAbortReason === "stale_revision"
                  ? `A newer saved version is available (server returned an older revision; newer revision required). Review the latest version before continuing. ${durabilityText}`
                  : postAbortReason === "edited_during_fetch"
                    ? `You edited this draft during conflict review. ${durabilityText}`
                    : `Conflict resolution was superseded before commit. ${durabilityText}`,
            };
          }

          if (markResult.status === "skipped_modified") {
            const refreshed = await readLocalResumeDraftBranchesDetailed(capturedUid, expectedId);
            if (isCurrentAttempt()) {
              const dirtyRemaining = refreshed.branches.filter((b) => b.dirty);
              conflictServerResumeRef.current = resolvedFresh;
              if (dirtyRemaining.length > 0) {
                setConflictBranches(dirtyRemaining);
                setSelectedBranchKey(dirtyRemaining[0].key);
                selectedBranchSnapshotRef.current = snapshotFromRecord(dirtyRemaining[0]);
                setConflictInfo(
                  buildConflictSummary({
                    reason: "other_tab",
                    local: latest.current,
                    localRevisionBase: dirtyRemaining[0].baseRevision,
                    localUpdatedAtMs: dirtyRemaining[0].updatedAtMs,
                    server: resolvedFresh,
                    serverSnapshotAvailable: true,
                  })
                );
              }
              applySyncState({
                cloud: "CONFLICT",
                hasHistoricalDraft: dirtyRemaining.length > 0,
              });
            }
            return {
              ok: false,
              error:
                "A newer draft update was written during recovery and was kept intact. Review the updated drafts before discarding.",
            };
          }

          if (markResult.status !== "marked") {
            if (isCurrentAttempt()) {
              applySyncState(
                {
                  cloud: "CONFLICT",
                  local: markResult.status === "unavailable" ? "UNAVAILABLE" : "FAILED",
                  hasHistoricalDraft: conflictBranchesRef.current.length > 0,
                },
                "Could not finish updating this draft. Your changes have not been discarded. Please retry."
              );
            }
            return {
              ok: false,
              error:
                "Could not finish updating this draft. Your changes have not been discarded. Please retry.",
            };
          }

          // Guard against a broadcast/edit arriving between IDB queue and JS oncomplete resolution.
          const postMarkGate = checkCommitGate(resolvedFresh);
          if (!postMarkGate.decision.ok) {
            if (isCurrentScope()) {
              applySyncState({
                cloud: "CONFLICT",
                hasHistoricalDraft: true,
              });
            }
            return {
              ok: false,
              error:
                postMarkGate.decision.reason === "stale_revision"
                  ? "A newer saved version is available (server returned an older revision; newer revision required). This draft was marked discarded in browser storage — save a copy or retry loading the latest version."
                  : postMarkGate.decision.reason === "edited_during_fetch"
                    ? "You edited this draft while updating recovery state. Keep this tab open to save your latest edits."
                    : "Conflict resolution was superseded before applying the latest version.",
            };
          }

          const markedKeySet = new Set(markResult.markedKeys);
          markedTargets = pendingTargets
            .filter((t) => markedKeySet.has(t.key))
            .map((t) => ({
              key: t.key,
              options: {
                ...t.options,
                expectedDiscarded: true,
              },
            }));
        }

        // Commit the resolution once discard decisions are durably persisted.
        pendingObsoleteCleanupRef.current = [];
        reload(resolvedFresh, { skipLocalDelete: true });

        // Post-commit conditional atomic cleanup: removes ONLY exact marked-discarded snapshots.
        // Newer/modified/unrelated writer branches remain completely untouched.
        // Even if deletion fails (e.g. AbortError), the durable discard marker prevents resurrection across reloads.
        if (capturedUid && markedTargets.length > 0) {
          const failedTargets: CapturedBranchDeleteSnapshot[] = [];
          let sawUnavailable = false;
          let sawModifiedPost = false;
          for (const target of markedTargets) {
            if (!mounted.current || uidRef.current !== capturedUid || resumeIdRef.current !== expectedId) {
              break;
            }
            const res = await deleteLocalResumeDraftBranchDetailed(
              capturedUid,
              expectedId,
              target.key,
              {
                ...target.options,
                maxBaseRevision: resolvedFresh.revision ?? 0,
                sessionFence: capturedFence,
              }
            );
            if (res.status === "unavailable") {
              sawUnavailable = true;
              failedTargets.push(target);
            } else if (res.status === "error") {
              failedTargets.push(target);
            } else if (res.status === "skipped_modified") {
              sawModifiedPost = true;
            }
          }

          if (failedTargets.length > 0) {
            pendingObsoleteCleanupRef.current = failedTargets;
            if (mounted.current && uidRef.current === capturedUid && resumeIdRef.current === expectedId) {
              applySyncState(
                {
                  local: sawUnavailable ? "UNAVAILABLE" : "FAILED",
                  hasHistoricalDraft: true,
                },
                "Latest version loaded — older draft couldn't be removed from browser storage. Retry when storage is available."
              );
            }
            return {
              ok: false,
              error:
                "Loaded the latest saved version, but browser storage could not remove the old draft copy. Retry when storage is available.",
            };
          }

          if (sawModifiedPost && mounted.current && uidRef.current === capturedUid && resumeIdRef.current === expectedId) {
            applySyncState(
              { hasHistoricalDraft: true },
              "Latest version loaded. A newer local draft branch appeared and was kept intact."
            );
          }
        }

        return { ok: true };
      } catch (failure) {
        if (!isCurrentAttempt()) {
          return {
            ok: false,
            error: "Conflict resolution was superseded by a newer update.",
          };
        }
        const isCurrentDurable = syncStateRef.current.local === "DURABLE";
        const hasEarlier = Boolean(syncStateRef.current.hasHistoricalDraft);
        const durabilityText = formatDurabilityNotice({
          currentDurable: isCurrentDurable,
          earlierDurable: hasEarlier,
        });
        const serverFailureDurabilityText = isCurrentDurable
          ? "Your local edits were preserved."
          : durabilityText;
        if (failure instanceof ApiClientError && failure.status === 401) {
          reauthBlocked.current = true;
          blocked.current = true;
          applySyncState({ auth: "REAUTH_REQUIRED", cloud: "CONFLICT" }, "");
          return {
            ok: false,
            error: `Your session expired. Sign in again to load the latest version. ${serverFailureDurabilityText}`,
          };
        }
        const message =
          failure instanceof ApiClientError
            ? `Couldn't load the latest saved version (${failure.message}). ${serverFailureDurabilityText}`
            : `Couldn't reach the server to load the latest saved version. ${serverFailureDurabilityText}`;
        return { ok: false, error: message };
      } finally {
        if (resolveSeq === conflictResolveSeqRef.current) {
          activeKeepServerRef.current = false;
        }
      }
    },
    [applySyncState, clearTimers, reload]
  );

  const undo = useCallback(() => {
    const previous = undoStack.current.pop();
    if (!previous) return;
    redoStack.current.push(latest.current);
    queue(previous);
  }, [queue]);

  const redo = useCallback(() => {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(latest.current);
    queue(next);
  }, [queue]);

  // Hydrate unsynced IndexedDB branches belonging strictly to (uid, resumeId).
  // Historical recovery records NEVER mark newer active edits as DURABLE.
  useEffect(() => {
    if (!uid) return;
    const scopeKey = `${uid}:${initial.id}`;
    if (recoveredOnceRef.current === scopeKey) return;
    recoveredOnceRef.current = scopeKey;

    let active = true;
    const capturedUid = uid;
    const capturedResumeId = initial.id;
    const capturedGeneration = ++editorGenerationRef.current;
    const capturedEditSeq = localEditSeqRef.current;
    const capturedServerRev = saved.current.revision ?? 0;

    void (async () => {
      if (!sessionFenceRef.current) {
        const liveFence = getActiveLocalSessionFence();
        if (liveFence) {
          sessionFenceRef.current = liveFence;
        } else {
          const readFence = await readCurrentLocalSessionFence();
          if (readFence.status === "active") {
            sessionFenceRef.current = readFence.fence;
            if (!getActiveLocalSessionFence()) {
              setActiveLocalSessionFence(readFence.fence);
            }
          } else if (readFence.status === "terminated") {
            sessionInvalidatedRef.current = true;
            blocked.current = true;
            return;
          }
        }
      }
      const capturedFence = sessionFenceRef.current ?? undefined;
      const readResult = await readLocalResumeDraftBranchesDetailed(
        capturedUid,
        capturedResumeId,
        capturedFence
      );
      if (
        !active ||
        !mounted.current ||
        sessionInvalidatedRef.current ||
        (capturedFence && !isLocalSessionFenceCurrent(capturedFence)) ||
        uidRef.current !== capturedUid ||
        resumeIdRef.current !== capturedResumeId ||
        readResult.status !== "ok"
      ) {
        if (readResult.status === "skipped_session") {
          sessionInvalidatedRef.current = true;
          blocked.current = true;
        }
        return;
      }

      const { branches, discardedBranches } = readResult;
      const dirtyBranches = branches.filter(
        (b) => b.dirty && b.payloadHash !== savedHashRef.current
      );
      if (dirtyBranches.length === 0) {
        // Opportunistically purge leftover already-discarded snapshots (exact match only).
        // Never touches active/newer drafts because `expectedDiscarded: true` is enforced atomically.
        for (const disc of discardedBranches) {
          void deleteLocalResumeDraftBranchDetailed(capturedUid, capturedResumeId, disc.key, {
            ...snapshotFromRecord(disc).options,
            expectedDiscarded: true,
            sessionFence: capturedFence,
          });
        }
        return;
      }

      const hasDiscardedSibling = discardedBranches.length > 0;
      const primary = dirtyBranches[0];
      const currentServerRev = saved.current.revision ?? 0;
      const decision = shouldAutoApplyRecoveredDraft({
        dirtyBranchCount: dirtyBranches.length,
        hasDiscardedSibling,
        branchBaseRevision: primary.baseRevision,
        currentServerRevision: currentServerRev,
        seqBeforeRead: capturedEditSeq,
        currentSeq: localEditSeqRef.current,
        generationBeforeRead: capturedGeneration,
        currentGeneration: editorGenerationRef.current,
        serverRevAtRead: capturedServerRev,
      });

      if (decision === "ignore_stale_generation") return;

      if (decision === "auto_apply") {
        const recovered = resolveEffectiveSpacing(primary.draft);
        recoveredBranchRef.current = snapshotFromRecord(primary);
        latest.current = recovered;
        setDraft(recovered);
        const offlineNow = typeof navigator !== "undefined" && !navigator.onLine;
        applySyncState(
          {
            cloud: offlineNow ? "OFFLINE" : "DIRTY",
            local: "DURABLE",
            hasHistoricalDraft: false,
          },
          ""
        );
        onLocalRecovered?.();
        if (!offlineNow) {
          void flushRef.current?.();
        }
        return;
      }

      // Preserve both active typed edits and recovered historical branches; surface conflict.
      const keepActiveEdits = decision === "conflict_edited_during_read";
      const displayLocal = keepActiveEdits
        ? latest.current
        : resolveEffectiveSpacing(primary.draft);

      conflictInstanceIdRef.current += 1;
      conflictServerResumeRef.current = saved.current;
      blocked.current = true;
      setConflictBranches(dirtyBranches);
      setSelectedBranchKey(primary.key);
      selectedBranchSnapshotRef.current = snapshotFromRecord(primary);

      if (!keepActiveEdits) {
        latest.current = displayLocal;
        setDraft(displayLocal);
      }

      setConflictInfo(
        buildConflictSummary({
          reason: "offline_stale_base",
          local: displayLocal,
          localRevisionBase: keepActiveEdits ? saved.current.revision ?? 0 : primary.baseRevision,
          localUpdatedAtMs: primary.updatedAtMs,
          server: saved.current,
          serverSnapshotAvailable: true,
        })
      );

      const message =
        decision === "conflict_multiple_branches"
          ? `${dirtyBranches.length} offline drafts were found for this resume. Review each draft, save a copy, or keep the latest saved version.`
          : decision === "conflict_ambiguous_discard_history"
            ? "A previously discarded draft is still awaiting cleanup on this device. Review this remaining draft before choosing whether to keep the latest saved version."
            : decision === "conflict_edited_during_read"
              ? "An offline draft finished loading after you started editing. Your current edits were kept — review the recovered draft before choosing."
              : "An offline draft on this device is based on an older version. Review differences, keep the latest saved version, or save your edits as a copy.";

          // CRITICAL (W42-02): Historical recovery MUST NOT falsely mark newer active edits DURABLE!
      if (keepActiveEdits) {
        applySyncState({ cloud: "CONFLICT", hasHistoricalDraft: true }, message);
      } else {
        applySyncState(
          {
            cloud: "CONFLICT",
            local: localEditSeqRef.current === capturedEditSeq ? "DURABLE" : syncStateRef.current.local,
            hasHistoricalDraft: true,
          },
          message
        );
      }
    })();

    return () => {
      active = false;
    };
  }, [uid, initial.id, onLocalRecovered, applySyncState]);

  useEffect(() => {
    mounted.current = true;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      const dirty = isDraftDirtyWithInFlight({
        nextHash: buildPayloadHash(latest.current),
        savedHash: savedHashRef.current,
        inFlightHash: inFlightPayloadRef.current?.hash ?? null,
      });
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const handleOnline = () => {
      if (blocked.current) return;
      clearTimeout(onlineTimer.current);
      const dirty = isDraftDirtyWithInFlight({
        nextHash: buildPayloadHash(latest.current),
        savedHash: savedHashRef.current,
        inFlightHash: inFlightPayloadRef.current?.hash ?? null,
      });
      if (dirty) {
        applySyncState({ cloud: "RETRYING" });
        onlineTimer.current = setTimeout(() => {
          onlineTimer.current = undefined;
          if (mounted.current && !blocked.current) {
            retryAttemptRef.current = 0;
            void flushRef.current?.();
          }
        }, ONLINE_RECONNECT_DEBOUNCE_MS);
      } else {
        applySyncState({ cloud: "SAVED", local: "NOT_NEEDED" }, "");
      }
    };
    const handleOffline = () => {
      clearTimers();
      const dirty = isDraftDirtyWithInFlight({
        nextHash: buildPayloadHash(latest.current),
        savedHash: savedHashRef.current,
        inFlightHash: inFlightPayloadRef.current?.hash ?? null,
      });
      if (dirty) {
        applySyncState({ cloud: "OFFLINE" });
      }
    };
    const handleVisibilityChange = () => {
      const dirty = isDraftDirtyWithInFlight({
        nextHash: buildPayloadHash(latest.current),
        savedHash: savedHashRef.current,
        inFlightHash: inFlightPayloadRef.current?.hash ?? null,
      });
      if (document.visibilityState === "hidden" && !blocked.current && dirty) {
        void flushRef.current?.({ keepalive: true });
      }
    };
    const handlePageHide = () => {
      const dirty = isDraftDirtyWithInFlight({
        nextHash: buildPayloadHash(latest.current),
        savedHash: savedHashRef.current,
        inFlightHash: inFlightPayloadRef.current?.hash ?? null,
      });
      if (!blocked.current && dirty) {
        void flushRef.current?.({ keepalive: true });
      }
    };

    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const fetchBroadcastRevision = (announcedRev: number, isRetry: boolean) => {
      if (
        sessionInvalidatedRef.current ||
        (sessionFenceRef.current && !isLocalSessionFenceCurrent(sessionFenceRef.current))
      ) {
        return;
      }
      const fetchSeq = ++broadcastFetchSeqRef.current;
      const capturedGeneration = editorGenerationRef.current;
      const capturedUid = uidRef.current;
      const capturedResumeId = resumeIdRef.current;
      const minRequiredRevision = Math.max(highestKnownRevisionRef.current, announcedRev);

      const isDirtyAtReceive = isDraftDirtyWithInFlight({
        nextHash: buildPayloadHash(latest.current),
        savedHash: savedHashRef.current,
        inFlightHash: inFlightPayloadRef.current?.hash ?? null,
      });

      if (isDirtyAtReceive && !isRetry) {
        const wasAlreadyConflict = syncStateRef.current.cloud === "CONFLICT";
        blocked.current = true;
        if (!wasAlreadyConflict) {
          conflictInstanceIdRef.current += 1;
        }
        applySyncState(
          { cloud: "CONFLICT" },
          "Newer version available from another tab. Review, keep latest, or save a copy."
        );
      }

      void fetchResumeById(capturedResumeId)
        .then((fresh) => {
          if (
            !mounted.current ||
            uidRef.current !== capturedUid ||
            resumeIdRef.current !== capturedResumeId
          ) {
            return;
          }
          const serverLatest = resolveEffectiveSpacing(fresh.resume);
          const liveRequiredRev = Math.max(highestKnownRevisionRef.current, minRequiredRevision);
          const isDirtyNow =
            blocked.current ||
            activeKeepServerRef.current ||
            isDraftDirtyWithInFlight({
              nextHash: buildPayloadHash(latest.current),
              savedHash: savedHashRef.current,
              inFlightHash: inFlightPayloadRef.current?.hash ?? null,
            });
          const outcome = resolveBroadcastFetchOutcome({
            fetchSeq,
            latestFetchSeq: broadcastFetchSeqRef.current,
            generation: capturedGeneration,
            currentGeneration: editorGenerationRef.current,
            isDirtyNow,
            fetched: serverLatest,
            fallbackRevision: liveRequiredRev,
            minRequiredRevision: liveRequiredRev,
            expectedResumeId: capturedResumeId,
            local: latest.current,
            localRevisionBase: saved.current.revision ?? 0,
          });
          if (outcome.action === "ignore") return;
          if (outcome.action === "stale") {
            // Bounded retry for transient stale read replicas — never regress or loop infinitely.
            if (broadcastRetryCountRef.current < MAX_BROADCAST_STALE_RETRIES) {
              broadcastRetryCountRef.current += 1;
              clearTimeout(broadcastRetryTimerRef.current);
              broadcastRetryTimerRef.current = setTimeout(() => {
                broadcastRetryTimerRef.current = undefined;
                if (mounted.current && editorGenerationRef.current === capturedGeneration) {
                  fetchBroadcastRevision(liveRequiredRev, true);
                }
              }, BROADCAST_STALE_RETRY_MS);
            }
            return;
          }
          if (outcome.action === "conflict") {
            blocked.current = true;
            if (outcome.serverResume) {
              broadcastRetryCountRef.current = 0;
              highestKnownRevisionRef.current = Math.max(
                highestKnownRevisionRef.current,
                outcome.serverResume.revision ?? 0
              );
              conflictServerResumeRef.current = outcome.serverResume;
              setConflictInfo(outcome.conflictInfo);
            } else if (!conflictServerResumeRef.current) {
              setConflictInfo(outcome.conflictInfo);
            }
            applySyncState(
              { cloud: "CONFLICT" },
              outcome.serverResume
                ? "Newer version saved in another tab. Review differences, keep latest, or save a copy."
                : "Newer version announced from another tab (waiting for authoritative server details)."
            );
            return;
          }
          broadcastRetryCountRef.current = 0;
          highestKnownRevisionRef.current = Math.max(
            highestKnownRevisionRef.current,
            outcome.serverResume.revision ?? 0
          );
          if (shouldAcceptResumeRevision(saved.current, outcome.serverResume)) {
            latest.current = outcome.serverResume;
            saved.current = outcome.serverResume;
            savedHashRef.current = buildPayloadHash(outcome.serverResume);
            undoStack.current = [];
            redoStack.current = [];
            setDraft(outcome.serverResume);
            applySyncState(
              { cloud: "CLEAN", local: "NOT_NEEDED", hasHistoricalDraft: false },
              ""
            );
            syncCaches(outcome.serverResume);
          }
        })
        .catch(() => {
          if (
            !mounted.current ||
            uidRef.current !== capturedUid ||
            resumeIdRef.current !== capturedResumeId
          ) {
            return;
          }
          const liveRequiredRev = Math.max(highestKnownRevisionRef.current, minRequiredRevision);
          const isDirtyNow =
            blocked.current ||
            activeKeepServerRef.current ||
            isDraftDirtyWithInFlight({
              nextHash: buildPayloadHash(latest.current),
              savedHash: savedHashRef.current,
              inFlightHash: inFlightPayloadRef.current?.hash ?? null,
            });
          const outcome = resolveBroadcastFetchOutcome({
            fetchSeq,
            latestFetchSeq: broadcastFetchSeqRef.current,
            generation: capturedGeneration,
            currentGeneration: editorGenerationRef.current,
            isDirtyNow,
            fetched: null,
            fallbackRevision: liveRequiredRev,
            minRequiredRevision: liveRequiredRev,
            expectedResumeId: capturedResumeId,
            local: latest.current,
            localRevisionBase: saved.current.revision ?? 0,
          });
          if (outcome.action === "conflict") {
            blocked.current = true;
            if (!conflictServerResumeRef.current) {
              setConflictInfo(outcome.conflictInfo);
            }
            applySyncState(
              { cloud: "CONFLICT" },
              "Newer version saved in another tab (details unavailable — retry to compare)."
            );
          }
        });
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        channel.onmessage = (
          event: MessageEvent<{ uid?: string; resumeId?: string; revision?: number }>
        ) => {
          const msg = event.data;
          if (
            msg?.uid === uid &&
            msg?.resumeId === initial.id &&
            typeof msg.revision === "number" &&
            Number.isFinite(msg.revision)
          ) {
            // Bound duplicate/older broadcast notifications against highest known revision.
            if (msg.revision <= highestKnownRevisionRef.current) return;
            highestKnownRevisionRef.current = msg.revision;
            broadcastRetryCountRef.current = 0;
            clearTimeout(broadcastRetryTimerRef.current);
            broadcastRetryTimerRef.current = undefined;
            fetchBroadcastRevision(msg.revision, false);
          }
        };
      } catch {
        channel = null;
      }
    }

    let sessionChannel: BroadcastChannel | null = null;
    const unsubscribeSession = subscribeLocalSessionInvalidated((invalidatedGen) => {
      const ownGen = sessionFenceRef.current?.generation;
      if (invalidatedGen !== undefined && ownGen !== undefined && ownGen > invalidatedGen) {
        return;
      }
      sessionInvalidatedRef.current = true;
      blocked.current = true;
      pendingObsoleteCleanupRef.current = [];
      clearTimers();
    });
    if (typeof BroadcastChannel !== "undefined") {
      try {
        sessionChannel = new BroadcastChannel(SESSION_FENCE_CHANNEL_NAME);
        sessionChannel.onmessage = (
          event: MessageEvent<{ type?: string; generation?: number; nonce?: string }>
        ) => {
          const msg = event.data;
          const ownFence = sessionFenceRef.current;
          if (!msg || typeof msg.generation !== "number") return;
          if (msg.type === "terminated") {
            if (!ownFence || ownFence.generation <= msg.generation) {
              sessionInvalidatedRef.current = true;
              blocked.current = true;
              pendingObsoleteCleanupRef.current = [];
              clearTimers();
            }
          } else if (msg.type === "activated") {
            // Never relabel an existing editor's captured generation; only mark invalidated
            // if a newer generation became active elsewhere (SG-01 / SG-04).
            if (ownFence && msg.generation > ownFence.generation) {
              sessionInvalidatedRef.current = true;
              blocked.current = true;
              pendingObsoleteCleanupRef.current = [];
              clearTimers();
            }
          }
        };
      } catch {
        sessionChannel = null;
      }
    }

    return () => {
      clearTimers();
      unsubscribeSession();
      sessionChannel?.close();
      const dirty = isDraftDirtyWithInFlight({
        nextHash: buildPayloadHash(latest.current),
        savedHash: savedHashRef.current,
        inFlightHash: inFlightPayloadRef.current?.hash ?? null,
      });
      if (
        !sessionInvalidatedRef.current &&
        !blocked.current &&
        dirty &&
        (typeof navigator === "undefined" || navigator.onLine)
      ) {
        pendingUnmountFlushRef.current = true;
        void flush({ keepalive: true, forceOnUnmount: true });
      }
      mounted.current = false;
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      channel?.close();
    };
  }, [applySyncState, clearTimers, flush, uid, initial.id, syncCaches]);

  return {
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
    reload,
    undo,
    redo,
    ...history,
  };
}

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
  canApplyFreshServerVersion,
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
  hashDraftPayload,
  readLocalResumeDraftBranches,
  saveLocalResumeDraft,
  type BranchDeleteOptions,
  type LocalResumeDraftRecord,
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
  const uidRef = useRef(uid);
  const resumeIdRef = useRef(initial.id);
  const editorGenerationRef = useRef(1);
  const conflictInstanceIdRef = useRef(0);
  const conflictResolveSeqRef = useRef(0);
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

  useEffect(() => {
    const scopeChanged = uidRef.current !== uid || resumeIdRef.current !== initial.id;
    uidRef.current = uid;
    resumeIdRef.current = initial.id;
    if (scopeChanged) {
      highestKnownRevisionRef.current = initial.revision ?? 0;
      broadcastRetryCountRef.current = 0;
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
      if (!uid) {
        applySyncState({ local: "UNAVAILABLE" });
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
        baseRevision,
        lastConfirmedRevision: saved.current.revision ?? 0,
        localRevision: capturedSeq,
        dirty,
        payloadHash,
        draft: value,
      }).then((result) => {
        if (!mounted.current) return;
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
    [uid, applySyncState]
  );

  const flush = useCallback(
    async (options?: { keepalive?: boolean; forceOnUnmount?: boolean; manual?: boolean }) => {
      clearTimers();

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
        applySyncState({ cloud: "CLEAN", local: "NOT_NEEDED" }, "");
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
                  });
                }
                const recovered = recoveredBranchRef.current;
                if (recovered && recovered.options.expectedHash === snapshotHash) {
                  recoveredBranchRef.current = null;
                  void deleteLocalResumeDraftBranchDetailed(uid, resolved.id, recovered.key, {
                    ...recovered.options,
                    maxBaseRevision: resolved.revision ?? 0,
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
            if (!mounted.current) return;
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
      const resolveSeq = ++conflictResolveSeqRef.current;
      const capturedUid = uidRef.current;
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

      const isCurrentAttempt = () =>
        mounted.current &&
        resolveSeq === conflictResolveSeqRef.current &&
        uidRef.current === capturedUid &&
        resumeIdRef.current === expectedId &&
        editorGenerationRef.current === capturedGeneration &&
        conflictInstanceIdRef.current === capturedConflictId;

      try {
        const fresh = await fetchResumeById(expectedId);
        if (!isCurrentAttempt()) {
          return {
            ok: false,
            error: "Conflict resolution was superseded by a newer update or session change.",
          };
        }

        const resolvedFresh = resolveEffectiveSpacing(fresh.resume);
        // Dynamically revalidate against the LATEST known required revision (not pre-fetch value!).
        const liveMinRevision = Math.max(
          highestKnownRevisionRef.current,
          conflictServerResumeRef.current?.revision ?? 0,
          saved.current.revision ?? 0
        );

        const decision = canApplyFreshServerVersion({
          expectedResumeId: expectedId,
          currentMinRevision: liveMinRevision,
          seqBeforeFetch,
          currentSeq: localEditSeqRef.current,
          fetched: resolvedFresh,
        });

        if (!decision.ok) {
          if (decision.reason === "edited_during_fetch") {
            if ((resolvedFresh.revision ?? 0) >= liveMinRevision) {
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
              error:
                "You edited this draft while loading the latest version. Review the updated changes before discarding.",
            };
          }
          if (decision.reason === "stale_revision") {
            return {
              ok: false,
              error: `The server returned an older revision than the newer revision required (${liveMinRevision}). Your local draft was kept safely — please retry.`,
            };
          }
          return {
            ok: false,
            error:
              "Received unexpected resume data from the server. Your local draft was kept safely.",
          };
        }

        highestKnownRevisionRef.current = Math.max(
          highestKnownRevisionRef.current,
          resolvedFresh.revision ?? 0
        );

        // Conditional atomic cleanup in IndexedDB using exact captured snapshots.
        if (capturedUid && deleteTargets.size > 0) {
          let sawModified = false;
          let sawUnavailable = false;
          let sawError = false;
          for (const target of deleteTargets.values()) {
            const res = await deleteLocalResumeDraftBranchDetailed(
              capturedUid,
              expectedId,
              target.key,
              {
                ...target.options,
                maxBaseRevision: resolvedFresh.revision ?? 0,
              }
            );
            if (!isCurrentAttempt()) {
              return {
                ok: false,
                error: "Conflict resolution was superseded during local cleanup.",
              };
            }
            if (res.status === "skipped_modified") sawModified = true;
            if (res.status === "unavailable") sawUnavailable = true;
            if (res.status === "error") sawError = true;
          }

          if (sawModified) {
            const refreshedBranches = await readLocalResumeDraftBranches(capturedUid, expectedId);
            if (isCurrentAttempt()) {
              const dirtyRemaining = refreshedBranches.filter((b) => b.dirty);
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
              applySyncState({ cloud: "CONFLICT", hasHistoricalDraft: dirtyRemaining.length > 0 });
            }
            return {
              ok: false,
              error:
                "A newer draft update was written during cleanup and was preserved. Review the updated drafts before discarding.",
            };
          }

          if (sawUnavailable || sawError) {
            applySyncState({
              local: sawUnavailable ? "UNAVAILABLE" : "FAILED",
              cloud: "CONFLICT",
            });
            return {
              ok: false,
              error:
                "Local browser storage could not clean up the resolved draft. Keep this page open or retry once storage is available.",
            };
          }
        }

        reload(resolvedFresh, { skipLocalDelete: true });
        return { ok: true };
      } catch (failure) {
        if (!isCurrentAttempt()) {
          return {
            ok: false,
            error: "Conflict resolution was superseded by a newer update.",
          };
        }
        if (failure instanceof ApiClientError && failure.status === 401) {
          reauthBlocked.current = true;
          blocked.current = true;
          applySyncState({ auth: "REAUTH_REQUIRED", cloud: "CONFLICT" }, "");
          return {
            ok: false,
            error:
              "Your session expired. Sign in again to load the latest version — your local edits were preserved.",
          };
        }
        const message =
          failure instanceof ApiClientError
            ? `Couldn't load the latest saved version (${failure.message}). Your local edits were preserved.`
            : "Couldn't reach the server to load the latest saved version. Your local edits were preserved — try again when online.";
        return { ok: false, error: message };
      }
    },
    [applySyncState, reload]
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

    void readLocalResumeDraftBranches(capturedUid, capturedResumeId).then((branches) => {
      if (
        !active ||
        !mounted.current ||
        uidRef.current !== capturedUid ||
        resumeIdRef.current !== capturedResumeId
      ) {
        return;
      }

      const dirtyBranches = branches.filter(
        (b) => b.dirty && b.payloadHash !== savedHashRef.current
      );
      if (dirtyBranches.length === 0) return;

      const primary = dirtyBranches[0];
      const currentServerRev = saved.current.revision ?? 0;
      const decision = shouldAutoApplyRecoveredDraft({
        dirtyBranchCount: dirtyBranches.length,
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
    });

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
          const isDirtyNow = isDraftDirtyWithInFlight({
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
          const isDirtyNow = isDraftDirtyWithInFlight({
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

    return () => {
      clearTimers();
      const dirty = isDraftDirtyWithInFlight({
        nextHash: buildPayloadHash(latest.current),
        savedHash: savedHashRef.current,
        inFlightHash: inFlightPayloadRef.current?.hash ?? null,
      });
      if (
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

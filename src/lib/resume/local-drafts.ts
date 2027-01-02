"use client";

import type { TailoredResume } from "@/types/resume";

const DB_NAME = "rb_workspace_drafts_v1";
const STORE_NAME = "resume_drafts";
const WATERMARK_STORE_NAME = "discard_watermarks";
const SESSION_META_STORE_NAME = "session_meta";
const SESSION_META_KEY = "global_session";
export const SESSION_FENCE_CHANNEL_NAME = "rb-session-fence";
const DB_VERSION = 4;
export const LOCAL_DRAFT_SCHEMA_VERSION = 2;

export interface LocalSessionFence {
  generation: number;
  nonce: string;
}

export interface LocalSessionMetaRecord {
  key: typeof SESSION_META_KEY;
  generation: number;
  nonce: string;
  state: "active" | "terminated";
  updatedAtMs: number;
}

export type SessionTerminationResult = {
  ok: boolean;
  generation?: number;
  skippedNewerSession?: boolean;
  reason?: "terminated" | "already_terminated" | "skipped_newer" | "unavailable" | "quota" | "error";
};

function generateFenceNonce(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function isValidLocalSessionFence(value: unknown): value is LocalSessionFence {
  if (!value || typeof value !== "object") return false;
  const f = value as Partial<LocalSessionFence>;
  return (
    typeof f.generation === "number" &&
    Number.isInteger(f.generation) &&
    f.generation >= 1 &&
    typeof f.nonce === "string" &&
    f.nonce.length > 0
  );
}

export function isSessionFenceAuthorized(
  captured: LocalSessionFence | undefined,
  meta: LocalSessionMetaRecord | null | undefined
): boolean {
  if (captured !== undefined) {
    if (!isValidLocalSessionFence(captured)) return false;
    if (!meta || meta.state !== "active") return false;
    return meta.generation === captured.generation && meta.nonce === captured.nonce;
  }
  // Unfenced direct/legacy callers fail closed whenever durable metadata indicates a
  // terminated session, while preserving isolated unit harnesses without AuthProvider.
  if (meta && meta.state !== "active") return false;
  return true;
}

let activeSessionFenceCache: LocalSessionFence | null = null;
let sessionTerminatedInMemory = false;
let lastInvalidatedGeneration = 0;
const sessionInvalidationListeners = new Set<(invalidatedGeneration?: number) => void>();

export function getActiveLocalSessionFence(): LocalSessionFence | null {
  return activeSessionFenceCache ? { ...activeSessionFenceCache } : null;
}

export function setActiveLocalSessionFence(fence: LocalSessionFence | null): void {
  if (!fence) {
    activeSessionFenceCache = null;
    return;
  }
  if (!isValidLocalSessionFence(fence)) return;
  if (fence.generation <= lastInvalidatedGeneration) return;
  sessionTerminatedInMemory = false;
  activeSessionFenceCache = { ...fence };
}

export function isLocalSessionFenceCurrent(fence: LocalSessionFence | null | undefined): boolean {
  if (!fence) return !sessionTerminatedInMemory;
  if (sessionTerminatedInMemory) return false;
  if (fence.generation <= lastInvalidatedGeneration) return false;
  if (!activeSessionFenceCache) {
    // Fresh tab load before AuthProvider finished reading IDB: defer final authority
    // to the atomic IndexedDB transaction on session_meta instead of falsely failing.
    return true;
  }
  return (
    activeSessionFenceCache.generation === fence.generation &&
    activeSessionFenceCache.nonce === fence.nonce
  );
}

export function subscribeLocalSessionInvalidated(
  listener: (invalidatedGeneration?: number) => void
): () => void {
  sessionInvalidationListeners.add(listener);
  return () => {
    sessionInvalidationListeners.delete(listener);
  };
}

export function invalidateLocalSessionInMemory(invalidatedGeneration?: number): void {
  if (invalidatedGeneration !== undefined) {
    lastInvalidatedGeneration = Math.max(lastInvalidatedGeneration, invalidatedGeneration);
  }
  if (
    invalidatedGeneration === undefined ||
    !activeSessionFenceCache ||
    activeSessionFenceCache.generation <= invalidatedGeneration
  ) {
    activeSessionFenceCache = null;
    sessionTerminatedInMemory = true;
  }
  for (const listener of sessionInvalidationListeners) {
    try {
      listener(invalidatedGeneration);
    } catch {
      // ignore subscriber errors during teardown
    }
  }
}

export function broadcastLocalSessionEvent(
  event:
    | { type: "terminated"; generation: number }
    | { type: "activated"; generation: number; nonce: string }
): void {
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(SESSION_FENCE_CHANNEL_NAME);
    channel.postMessage(event);
    channel.close();
  } catch {
    // Ignore BroadcastChannel restriction (frozen/sandboxed contexts still fenced in IDB).
  }
}

export interface DiscardWatermarkRecord {
  key: string;
  uid: string;
  resumeId: string;
  writerId?: string;
  writerGeneration: number;
  discardedThroughLocalRevision: number;
  discardedBaseRevision: number;
  discardedAgainstServerRevision: number;
  recordedAtMs: number;
}

export interface LocalResumeDraftRecord {
  key: string;
  uid: string;
  resumeId: string;
  writerId?: string;
  writerGeneration?: number;
  baseRevision: number;
  lastConfirmedRevision?: number;
  localRevision?: number;
  schemaVersion?: number;
  dirty: boolean;
  discarded?: boolean;
  discardedAtMs?: number;
  discardedAgainstServerRevision?: number;
  payloadHash: string;
  updatedAtMs: number;
  draft: TailoredResume;
}

function isValidLocalDraftRecord(
  value: unknown,
  uid: string,
  resumeId: string
): value is LocalResumeDraftRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<LocalResumeDraftRecord>;
  if (r.uid !== uid || r.resumeId !== resumeId) return false;
  if (typeof r.baseRevision !== "number" || !Number.isFinite(r.baseRevision)) return false;
  if (typeof r.dirty !== "boolean" || typeof r.payloadHash !== "string") return false;
  // Accept legacy v0 (undefined), v1, and v2 records; reject unknown future schema versions.
  if (
    r.schemaVersion !== undefined &&
    r.schemaVersion !== 1 &&
    r.schemaVersion !== LOCAL_DRAFT_SCHEMA_VERSION
  ) {
    return false;
  }
  if (r.discarded !== undefined && typeof r.discarded !== "boolean") return false;
  const d = r.draft as Partial<TailoredResume> | undefined;
  if (!d || typeof d !== "object") return false;
  if (typeof d.id !== "string" || typeof d.title !== "string") return false;
  if (!d.tailored_content || typeof d.tailored_content !== "object") return false;
  return true;
}

export interface LocalDraftSaveResult {
  ok: boolean;
  reason: "saved" | "skipped_stale" | "skipped_session" | "unavailable" | "quota" | "error";
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; code?: number; message?: string };
  return (
    e.name === "QuotaExceededError" ||
    e.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    e.code === 22 ||
    e.code === 1014 ||
    (typeof e.message === "string" && /quota/i.test(e.message))
  );
}

export function hashDraftPayload(payload: {
  title: string;
  template_id: string;
  spacing_mode: string;
  tailored_content: unknown;
  diff_items: unknown;
}): string {
  const serialized = JSON.stringify([
    payload.title,
    payload.template_id,
    payload.spacing_mode,
    payload.tailored_content,
    payload.diff_items,
  ]);
  // Fast deterministic FNV-1a 32-bit digest for client dirty comparison (non-cryptographic).
  let hash = 0x811c9dc5;
  for (let i = 0; i < serialized.length; i += 1) {
    hash ^= serialized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${serialized.length}:${(hash >>> 0).toString(16)}`;
}

function normalizeWriterId(writerId: unknown): string | undefined {
  return typeof writerId === "string" && writerId.length > 0 ? writerId : undefined;
}

function makeKey(uid: string, resumeId: string, writerId?: string): string {
  const w = normalizeWriterId(writerId);
  return w ? `${uid}:${resumeId}:${w}` : `${uid}:${resumeId}`;
}

export function makeDiscardWatermarkKey(
  uid: string,
  resumeId: string,
  writerId?: string
): string {
  const w = normalizeWriterId(writerId);
  return `${uid}:${resumeId}:${w ?? "__legacy__"}`;
}

function normalizeRevision(val: unknown): number {
  return typeof val === "number" && Number.isFinite(val) ? val : 0;
}

export function isWriteBlockedByWatermark(
  incoming: {
    uid: string;
    resumeId: string;
    writerId?: string;
    writerGeneration?: number;
    localRevision?: number;
    baseRevision: number;
  },
  watermark: DiscardWatermarkRecord | null | undefined
): boolean {
  if (!watermark) return false;
  if (
    watermark.uid !== incoming.uid ||
    watermark.resumeId !== incoming.resumeId ||
    normalizeWriterId(watermark.writerId) !== normalizeWriterId(incoming.writerId)
  ) {
    return false;
  }
  const incGen = normalizeRevision(incoming.writerGeneration);
  const wmGen = normalizeRevision(watermark.writerGeneration);
  if (incGen < wmGen) return true;
  if (incGen > wmGen) return false;
  // Same writer lifecycle: localRevision <= discardedThroughLocalRevision is ALWAYS stale,
  // even if the delayed write carried a newer server baseRevision.
  const incLocal = normalizeRevision(incoming.localRevision);
  const wmLocal = normalizeRevision(watermark.discardedThroughLocalRevision);
  return incLocal <= wmLocal;
}

export function advanceDiscardWatermark(
  existing: DiscardWatermarkRecord | null | undefined,
  incoming: DiscardWatermarkRecord
): DiscardWatermarkRecord {
  if (!existing) return incoming;
  const exGen = normalizeRevision(existing.writerGeneration);
  const incGen = normalizeRevision(incoming.writerGeneration);
  if (incGen < exGen) {
    return existing;
  }
  if (incGen > exGen) {
    return {
      ...incoming,
      discardedAgainstServerRevision: Math.max(
        normalizeRevision(existing.discardedAgainstServerRevision),
        normalizeRevision(incoming.discardedAgainstServerRevision)
      ),
    };
  }
  return {
    key: existing.key,
    uid: existing.uid,
    resumeId: existing.resumeId,
    ...(existing.writerId ? { writerId: existing.writerId } : {}),
    writerGeneration: exGen,
    discardedThroughLocalRevision: Math.max(
      normalizeRevision(existing.discardedThroughLocalRevision),
      normalizeRevision(incoming.discardedThroughLocalRevision)
    ),
    discardedBaseRevision: Math.max(
      normalizeRevision(existing.discardedBaseRevision),
      normalizeRevision(incoming.discardedBaseRevision)
    ),
    discardedAgainstServerRevision: Math.max(
      normalizeRevision(existing.discardedAgainstServerRevision),
      normalizeRevision(incoming.discardedAgainstServerRevision)
    ),
    recordedAtMs: Math.max(
      normalizeRevision(existing.recordedAtMs),
      normalizeRevision(incoming.recordedAtMs)
    ),
  };
}

function isValidDiscardWatermarkRecord(
  value: unknown,
  uid: string,
  resumeId: string
): value is DiscardWatermarkRecord {
  if (!value || typeof value !== "object") return false;
  const w = value as Partial<DiscardWatermarkRecord>;
  if (w.uid !== uid || w.resumeId !== resumeId) return false;
  if (typeof w.key !== "string") return false;
  if (typeof w.discardedThroughLocalRevision !== "number" || !Number.isFinite(w.discardedThroughLocalRevision)) {
    return false;
  }
  if (typeof w.writerGeneration !== "number" || !Number.isFinite(w.writerGeneration)) {
    return false;
  }
  return true;
}

function safeCloseDb(db: IDBDatabase) {
  try {
    db.close();
  } catch {
    // ignore close errors
  }
}

function attachAutoClose(db: IDBDatabase) {
  try {
    db.onversionchange = () => safeCloseDb(db);
  } catch {
    // ignore environments where onversionchange is readonly
  }
}

type OpenDbOutcome =
  | { status: "ok"; db: IDBDatabase }
  | { status: "unavailable" | "error" };

function openDraftDb(): Promise<OpenDbOutcome> {
  if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
    return Promise.resolve({ status: "unavailable" });
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        const tx = request.transaction;
        let draftStore: IDBObjectStore;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          draftStore = db.createObjectStore(STORE_NAME, { keyPath: "key" });
        } else if (tx) {
          draftStore = tx.objectStore(STORE_NAME);
        } else {
          return;
        }
        if (typeof draftStore.indexNames?.contains === "function" && !draftStore.indexNames.contains("by_uid")) {
          draftStore.createIndex("by_uid", "uid", { unique: false });
        }
        if (typeof draftStore.indexNames?.contains === "function" && !draftStore.indexNames.contains("by_uid_resume")) {
          draftStore.createIndex("by_uid_resume", ["uid", "resumeId"], { unique: false });
        }

        // Non-destructive v2 -> v3 upgrade: create lightweight discard_watermarks store
        // and migrate any previously persisted `discarded: true` draft records into watermarks
        // without touching or deleting any existing draft content.
        let wmStore: IDBObjectStore;
        if (!db.objectStoreNames.contains(WATERMARK_STORE_NAME)) {
          wmStore = db.createObjectStore(WATERMARK_STORE_NAME, { keyPath: "key" });
        } else if (tx) {
          wmStore = tx.objectStore(WATERMARK_STORE_NAME);
        } else {
          return;
        }
        if (typeof wmStore.indexNames?.contains === "function" && !wmStore.indexNames.contains("by_uid")) {
          wmStore.createIndex("by_uid", "uid", { unique: false });
        }
        if (typeof wmStore.indexNames?.contains === "function" && !wmStore.indexNames.contains("by_uid_resume")) {
          wmStore.createIndex("by_uid_resume", ["uid", "resumeId"], { unique: false });
        }

        // Non-destructive v3 -> v4 upgrade: create lightweight non-PII session_meta store
        // so durable logout/account-switch fencing survives clearing drafts and watermarks.
        if (!db.objectStoreNames.contains(SESSION_META_STORE_NAME)) {
          db.createObjectStore(SESSION_META_STORE_NAME, { keyPath: "key" });
        }

        if (typeof draftStore.openCursor === "function") {
          const cursorReq = draftStore.openCursor();
          cursorReq.onsuccess = () => {
            const cursor = cursorReq.result;
            if (!cursor) return;
            const row = cursor.value as Partial<LocalResumeDraftRecord> | undefined;
            if (row && row.discarded === true && typeof row.uid === "string" && typeof row.resumeId === "string") {
              const rowWriterId = normalizeWriterId(row.writerId);
              const wmKey = makeDiscardWatermarkKey(row.uid, row.resumeId, rowWriterId);
              const existingWmReq = wmStore.get(wmKey);
              existingWmReq.onsuccess = () => {
                const incomingWm: DiscardWatermarkRecord = {
                  key: wmKey,
                  uid: row.uid!,
                  resumeId: row.resumeId!,
                  ...(rowWriterId ? { writerId: rowWriterId } : {}),
                  writerGeneration: normalizeRevision(row.writerGeneration),
                  discardedThroughLocalRevision: normalizeRevision(row.localRevision),
                  discardedBaseRevision: normalizeRevision(row.baseRevision),
                  discardedAgainstServerRevision: Math.max(
                    normalizeRevision(row.discardedAgainstServerRevision),
                    normalizeRevision(row.baseRevision)
                  ),
                  recordedAtMs: normalizeRevision(row.discardedAtMs) || Date.now(),
                };
                wmStore.put(
                  advanceDiscardWatermark(
                    existingWmReq.result as DiscardWatermarkRecord | undefined,
                    incomingWm
                  )
                );
              };
            }
            cursor.continue();
          };
        }
      };
      request.onsuccess = () => {
        attachAutoClose(request.result);
        resolve({ status: "ok", db: request.result });
      };
      request.onerror = () => resolve({ status: "error" });
      request.onblocked = () => resolve({ status: "error" });
    } catch {
      resolve({ status: "error" });
    }
  });
}

function isRecordStale(
  existing: LocalResumeDraftRecord,
  incomingBaseRevision: number,
  incomingLocalRevision: number
): boolean {
  if (existing.baseRevision > incomingBaseRevision) return true;
  if (existing.baseRevision < incomingBaseRevision) return false;
  const existingLocalRev =
    typeof existing.localRevision === "number" && Number.isFinite(existing.localRevision)
      ? existing.localRevision
      : 0;
  return existingLocalRev > incomingLocalRevision;
}

export async function readCurrentLocalSessionFence(): Promise<
  | { status: "active"; fence: LocalSessionFence }
  | { status: "terminated"; generation: number }
  | { status: "missing" | "unavailable" | "error" }
> {
  const opened = await openDraftDb();
  if (opened.status !== "ok") {
    return { status: opened.status === "unavailable" ? "unavailable" : "error" };
  }
  const { db } = opened;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (
      result:
        | { status: "active"; fence: LocalSessionFence }
        | { status: "terminated"; generation: number }
        | { status: "missing" | "unavailable" | "error" }
    ) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(result);
    };
    try {
      if (!db.objectStoreNames.contains(SESSION_META_STORE_NAME)) {
        finish({ status: "missing" });
        return;
      }
      const tx = db.transaction(SESSION_META_STORE_NAME, "readonly");
      const req = tx.objectStore(SESSION_META_STORE_NAME).get(SESSION_META_KEY);
      let meta: LocalSessionMetaRecord | undefined;
      req.onsuccess = () => {
        meta = req.result as LocalSessionMetaRecord | undefined;
      };
      req.onerror = () => finish({ status: "error" });
      tx.oncomplete = () => {
        if (!meta) {
          finish({ status: "missing" });
          return;
        }
        if (meta.state === "active" && isValidLocalSessionFence(meta)) {
          finish({ status: "active", fence: { generation: meta.generation, nonce: meta.nonce } });
          return;
        }
        finish({ status: "terminated", generation: normalizeRevision(meta.generation) });
      };
      tx.onerror = () => finish({ status: "error" });
      tx.onabort = () => finish({ status: "error" });
    } catch {
      finish({ status: "error" });
    }
  });
}

export async function activateOrReadLocalSessionFence(): Promise<
  { ok: true; fence: LocalSessionFence; rotated: boolean } | { ok: false; reason: "unavailable" | "quota" | "error" }
> {
  const opened = await openDraftDb();
  if (opened.status !== "ok") {
    return { ok: false, reason: opened.status };
  }
  const { db } = opened;
  return new Promise((resolve) => {
    let settled = false;
    let outcome:
      | { ok: true; fence: LocalSessionFence; rotated: boolean }
      | { ok: false; reason: "unavailable" | "quota" | "error" } = { ok: false, reason: "error" };
    const finish = (res: typeof outcome) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(res);
    };
    try {
      const tx = db.transaction(SESSION_META_STORE_NAME, "readwrite");
      const store = tx.objectStore(SESSION_META_STORE_NAME);
      const getReq = store.get(SESSION_META_KEY);
      getReq.onsuccess = () => {
        const existing = getReq.result as LocalSessionMetaRecord | undefined;
        if (existing && existing.state === "active" && isValidLocalSessionFence(existing)) {
          const fence = { generation: existing.generation, nonce: existing.nonce };
          outcome = { ok: true, fence, rotated: false };
          return;
        }
        const nextRecord: LocalSessionMetaRecord = {
          key: SESSION_META_KEY,
          generation: Math.max(0, normalizeRevision(existing?.generation)) + 1,
          nonce: generateFenceNonce(),
          state: "active",
          updatedAtMs: Date.now(),
        };
        try {
          const putReq = store.put(nextRecord);
          putReq.onerror = () => {
            try { tx.abort(); } catch {}
            finish({ ok: false, reason: isQuotaError(putReq.error) ? "quota" : "error" });
          };
          outcome = {
            ok: true,
            fence: { generation: nextRecord.generation, nonce: nextRecord.nonce },
            rotated: true,
          };
        } catch (err) {
          try { tx.abort(); } catch {}
          finish({ ok: false, reason: isQuotaError(err) ? "quota" : "error" });
        }
      };
      getReq.onerror = () => {
        try { tx.abort(); } catch {}
        finish({ ok: false, reason: "error" });
      };
      tx.oncomplete = () => {
        if (outcome.ok) {
          setActiveLocalSessionFence(outcome.fence);
          if (outcome.rotated) {
            broadcastLocalSessionEvent({
              type: "activated",
              generation: outcome.fence.generation,
              nonce: outcome.fence.nonce,
            });
          }
        }
        finish(outcome);
      };
      tx.onerror = () => finish({ ok: false, reason: isQuotaError(tx.error) ? "quota" : "error" });
      tx.onabort = () => finish({ ok: false, reason: isQuotaError(tx.error) ? "quota" : "error" });
    } catch (err) {
      finish({ ok: false, reason: isQuotaError(err) ? "quota" : "error" });
    }
  });
}

export async function terminateLocalSessionAndClearDrafts(options?: {
  uid?: string;
  clearAll?: boolean;
  expectedGeneration?: number;
  reactivate?: boolean;
}): Promise<SessionTerminationResult & { nextFence?: LocalSessionFence }> {
  const opened = await openDraftDb();
  if (opened.status !== "ok") {
    return { ok: false, reason: opened.status };
  }
  const { db } = opened;
  const clearAll = Boolean(options?.clearAll || !options?.uid);
  const uid = options?.uid;
  const expectedGeneration = options?.expectedGeneration;
  const reactivate = Boolean(options?.reactivate);

  return new Promise((resolve) => {
    let settled = false;
    let errored = false;
    let outcome: SessionTerminationResult & { nextFence?: LocalSessionFence } = {
      ok: false,
      reason: "error",
    };
    const finish = (res: typeof outcome) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(res);
    };

    try {
      const storeNames = [STORE_NAME, WATERMARK_STORE_NAME, SESSION_META_STORE_NAME].filter((n) =>
        db.objectStoreNames.contains(n)
      );
      if (!storeNames.includes(SESSION_META_STORE_NAME)) {
        finish({ ok: false, reason: "error" });
        return;
      }
      const tx = db.transaction(storeNames, "readwrite");
      const metaStore = tx.objectStore(SESSION_META_STORE_NAME);
      const getMetaReq = metaStore.get(SESSION_META_KEY);

      getMetaReq.onsuccess = () => {
        const existing = getMetaReq.result as LocalSessionMetaRecord | undefined;
        const existingGen = Math.max(0, normalizeRevision(existing?.generation));

        // Guard against delayed duplicate logout clobbering a newer authenticated session (INV-S07).
        if (
          expectedGeneration !== undefined &&
          existing &&
          existing.state === "active" &&
          existingGen > expectedGeneration
        ) {
          outcome = {
            ok: false,
            generation: existingGen,
            skippedNewerSession: true,
            reason: "skipped_newer",
          };
          return;
        }
        // Repeated logout against an already-terminated session is idempotent (SG-32).
        if (!reactivate && existing && existing.state === "terminated") {
          outcome = { ok: true, generation: existingGen, reason: "already_terminated" };
          return;
        }

        const nextRecord: LocalSessionMetaRecord = {
          key: SESSION_META_KEY,
          generation: existingGen + 1,
          nonce: generateFenceNonce(),
          state: reactivate ? "active" : "terminated",
          updatedAtMs: Date.now(),
        };
        try {
          const putMetaReq = metaStore.put(nextRecord);
          putMetaReq.onerror = () => {
            errored = true;
            try { tx.abort(); } catch {}
            finish({ ok: false, reason: isQuotaError(putMetaReq.error) ? "quota" : "error" });
          };
        } catch (err) {
          errored = true;
          try { tx.abort(); } catch {}
          finish({ ok: false, reason: isQuotaError(err) ? "quota" : "error" });
          return;
        }

        const clearStoreForScope = (storeName: string) => {
          if (!db.objectStoreNames.contains(storeName)) return;
          const store = tx.objectStore(storeName);
          if (clearAll) {
            const cReq = store.clear();
            cReq.onerror = () => {
              errored = true;
            };
          } else if (uid) {
            if (typeof store.indexNames?.contains === "function" && store.indexNames.contains("by_uid")) {
              const keysReq = store.index("by_uid").getAllKeys(uid);
              keysReq.onsuccess = () => {
                for (const key of keysReq.result ?? []) {
                  store.delete(key);
                }
              };
              keysReq.onerror = () => {
                errored = true;
              };
            } else if (typeof store.openCursor === "function") {
              const cursorReq = store.openCursor();
              cursorReq.onsuccess = () => {
                const cursor = cursorReq.result;
                if (!cursor) return;
                const row = cursor.value as { uid?: unknown } | undefined;
                if (row?.uid === uid || (typeof cursor.key === "string" && cursor.key.startsWith(`${uid}:`))) {
                  cursor.delete();
                }
                cursor.continue();
              };
              cursorReq.onerror = () => {
                errored = true;
              };
            }
          }
        };

        clearStoreForScope(STORE_NAME);
        clearStoreForScope(WATERMARK_STORE_NAME);

        outcome = {
          ok: true,
          generation: nextRecord.generation,
          reason: "terminated",
          ...(reactivate
            ? { nextFence: { generation: nextRecord.generation, nonce: nextRecord.nonce } }
            : {}),
        };
      };
      getMetaReq.onerror = () => {
        errored = true;
        try { tx.abort(); } catch {}
        finish({ ok: false, reason: "error" });
      };
      tx.oncomplete = () => {
        if (errored) {
          finish({ ok: false, reason: "error" });
          return;
        }
        if (outcome.ok && outcome.generation !== undefined) {
          if (reactivate && outcome.nextFence) {
            setActiveLocalSessionFence(outcome.nextFence);
            broadcastLocalSessionEvent({
              type: "activated",
              generation: outcome.nextFence.generation,
              nonce: outcome.nextFence.nonce,
            });
          } else {
            invalidateLocalSessionInMemory(outcome.generation);
            broadcastLocalSessionEvent({ type: "terminated", generation: outcome.generation });
          }
        }
        finish(outcome);
      };
      tx.onerror = () => finish({ ok: false, reason: isQuotaError(tx.error) ? "quota" : "error" });
      tx.onabort = () => finish({ ok: false, reason: isQuotaError(tx.error) ? "quota" : "error" });
    } catch (err) {
      finish({ ok: false, reason: isQuotaError(err) ? "quota" : "error" });
    }
  });
}

export async function saveLocalResumeDraft(
  uid: string,
  resumeId: string,
  entry: {
    writerId?: string;
    writerGeneration?: number;
    sessionFence?: LocalSessionFence;
    baseRevision: number;
    lastConfirmedRevision?: number;
    localRevision?: number;
    dirty: boolean;
    payloadHash: string;
    draft: TailoredResume;
  }
): Promise<LocalDraftSaveResult> {
  if (!uid || !resumeId) {
    return { ok: false, reason: "error" };
  }

  const opened = await openDraftDb();
  if (opened.status !== "ok") {
    return { ok: false, reason: opened.status };
  }

  const { db } = opened;
  const normWriterId = normalizeWriterId(entry.writerId);
  const key = makeKey(uid, resumeId, normWriterId);
  const wmKey = makeDiscardWatermarkKey(uid, resumeId, normWriterId);
  const incomingLocalRev = normalizeRevision(entry.localRevision);
  const incomingWriterGen = normalizeRevision(entry.writerGeneration);
  const record: LocalResumeDraftRecord = {
    key,
    uid,
    resumeId,
    ...(normWriterId ? { writerId: normWriterId } : {}),
    writerGeneration: incomingWriterGen,
    baseRevision: entry.baseRevision,
    lastConfirmedRevision: entry.lastConfirmedRevision ?? entry.baseRevision,
    localRevision: incomingLocalRev,
    schemaVersion: LOCAL_DRAFT_SCHEMA_VERSION,
    dirty: entry.dirty,
    discarded: false,
    payloadHash: entry.payloadHash,
    updatedAtMs: Date.now(),
    draft: entry.draft,
  };

  return new Promise<LocalDraftSaveResult>((resolve) => {
    let settled = false;
    let outcome: LocalDraftSaveResult = { ok: true, reason: "saved" };
    const finish = (result: LocalDraftSaveResult) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(result);
    };

    try {
      // Single atomic readwrite transaction spans ALL THREE stores so session fence check,
      // watermark check, and draft write have zero TOCTOU gap.
      const hasMetaStore = db.objectStoreNames.contains(SESSION_META_STORE_NAME);
      const txStores = hasMetaStore
        ? [STORE_NAME, WATERMARK_STORE_NAME, SESSION_META_STORE_NAME]
        : [STORE_NAME, WATERMARK_STORE_NAME];
      const tx = db.transaction(txStores, "readwrite");
      const draftStore = tx.objectStore(STORE_NAME);
      const wmStore = tx.objectStore(WATERMARK_STORE_NAME);

      let existingLoaded = false;
      let wmLoaded = false;
      let metaLoaded = !hasMetaStore;
      let existing: LocalResumeDraftRecord | null = null;
      let watermark: DiscardWatermarkRecord | null = null;
      let sessionMeta: LocalSessionMetaRecord | null = null;
      let aborted = false;

      const failClosed = (err: unknown) => {
        if (aborted) return;
        aborted = true;
        try { tx.abort(); } catch {}
        finish({ ok: false, reason: isQuotaError(err) ? "quota" : "error" });
      };

      const maybeCommit = () => {
        if (aborted || !existingLoaded || !wmLoaded || !metaLoaded) return;
        if (!isSessionFenceAuthorized(entry.sessionFence, sessionMeta)) {
          outcome = { ok: false, reason: "skipped_session" };
          return;
        }
        if (
          isWriteBlockedByWatermark(
            {
              uid,
              resumeId,
              writerId: entry.writerId,
              writerGeneration: incomingWriterGen,
              localRevision: incomingLocalRev,
              baseRevision: entry.baseRevision,
            },
            watermark
          )
        ) {
          outcome = { ok: false, reason: "skipped_stale" };
          return;
        }
        if (
          existing &&
          existing.uid === uid &&
          existing.resumeId === resumeId &&
          (isRecordStale(existing, entry.baseRevision, incomingLocalRev) ||
            (existing.discarded === true &&
              existing.baseRevision === entry.baseRevision &&
              normalizeRevision(existing.localRevision) === incomingLocalRev))
        ) {
          outcome = { ok: false, reason: "skipped_stale" };
          return;
        }
        try {
          const putReq = draftStore.put(record);
          putReq.onerror = () => failClosed(putReq.error);
        } catch (putErr) {
          failClosed(putErr);
        }
      };

      const existingReq = draftStore.get(key);
      existingReq.onsuccess = () => {
        existing = (existingReq.result as LocalResumeDraftRecord | undefined) ?? null;
        existingLoaded = true;
        maybeCommit();
      };
      existingReq.onerror = () => failClosed(existingReq.error);

      const wmReq = wmStore.get(wmKey);
      wmReq.onsuccess = () => {
        watermark = (wmReq.result as DiscardWatermarkRecord | undefined) ?? null;
        wmLoaded = true;
        maybeCommit();
      };
      wmReq.onerror = () => failClosed(wmReq.error);

      if (hasMetaStore) {
        const metaReq = tx.objectStore(SESSION_META_STORE_NAME).get(SESSION_META_KEY);
        metaReq.onsuccess = () => {
          sessionMeta = (metaReq.result as LocalSessionMetaRecord | undefined) ?? null;
          metaLoaded = true;
          maybeCommit();
        };
        metaReq.onerror = () => failClosed(metaReq.error);
      }

      tx.oncomplete = () => {
        if (!aborted) finish(outcome);
      };
      tx.onerror = () => failClosed(tx.error);
      tx.onabort = () => failClosed(tx.error);
    } catch (err) {
      finish({ ok: false, reason: isQuotaError(err) ? "quota" : "error" });
    }
  });
}

function sortBranchesNewestFirst(records: LocalResumeDraftRecord[]): LocalResumeDraftRecord[] {
  return [...records].sort((a, b) => {
    const tDiff = (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
    if (tDiff !== 0) return tDiff;
    const revDiff = (b.baseRevision ?? 0) - (a.baseRevision ?? 0);
    if (revDiff !== 0) return revDiff;
    return (b.localRevision ?? 0) - (a.localRevision ?? 0);
  });
}

export type LocalDraftReadStatus = "ok" | "skipped_session" | "unavailable" | "error";

export interface LocalDraftReadResult {
  status: LocalDraftReadStatus;
  branches: LocalResumeDraftRecord[];
  discardedBranches: LocalResumeDraftRecord[];
  watermarks: DiscardWatermarkRecord[];
}

export async function readLocalResumeDraftBranchesDetailed(
  uid: string,
  resumeId: string,
  sessionFence?: LocalSessionFence
): Promise<LocalDraftReadResult> {
  if (!uid || !resumeId) return { status: "error", branches: [], discardedBranches: [], watermarks: [] };
  const opened = await openDraftDb();
  if (opened.status !== "ok") {
    return {
      status: opened.status === "unavailable" ? "unavailable" : "error",
      branches: [],
      discardedBranches: [],
      watermarks: [],
    };
  }

  const { db } = opened;
  const legacyKey = makeKey(uid, resumeId);
  return new Promise<LocalDraftReadResult>((resolve) => {
    let settled = false;
    let errored = false;
    const finish = (result: LocalDraftReadResult) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(result);
    };

    try {
      const hasMetaStore = db.objectStoreNames.contains(SESSION_META_STORE_NAME);
      const txStores = hasMetaStore
        ? [STORE_NAME, WATERMARK_STORE_NAME, SESSION_META_STORE_NAME]
        : [STORE_NAME, WATERMARK_STORE_NAME];
      const tx = db.transaction(txStores, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const wmStore = tx.objectStore(WATERMARK_STORE_NAME);
      const collected = new Map<string, LocalResumeDraftRecord>();
      const watermarksByKey = new Map<string, DiscardWatermarkRecord>();
      let sessionMeta: LocalSessionMetaRecord | null = null;

      if (hasMetaStore) {
        const metaReq = tx.objectStore(SESSION_META_STORE_NAME).get(SESSION_META_KEY);
        metaReq.onsuccess = () => {
          sessionMeta = (metaReq.result as LocalSessionMetaRecord | undefined) ?? null;
        };
        metaReq.onerror = () => {
          errored = true;
        };
      }

      const addIfValid = (raw: unknown) => {
        if (isValidLocalDraftRecord(raw, uid, resumeId)) {
          collected.set(raw.key, raw);
        }
      };
      const addWmIfValid = (raw: unknown) => {
        if (isValidDiscardWatermarkRecord(raw, uid, resumeId)) {
          watermarksByKey.set(raw.key, raw);
        }
      };

      const legacyReq = store.get(legacyKey);
      legacyReq.onsuccess = () => addIfValid(legacyReq.result);
      legacyReq.onerror = () => {
        errored = true;
      };

      if (typeof store.indexNames?.contains === "function" && store.indexNames.contains("by_uid_resume")) {
        const idxReq = store.index("by_uid_resume").getAll([uid, resumeId]);
        idxReq.onsuccess = () => {
          const rows = Array.isArray(idxReq.result) ? idxReq.result : [];
          for (const row of rows) addIfValid(row);
        };
        idxReq.onerror = () => {
          errored = true;
        };
      } else if (typeof store.indexNames?.contains === "function" && store.indexNames.contains("by_uid")) {
        const idxReq = store.index("by_uid").getAll(uid);
        idxReq.onsuccess = () => {
          const rows = Array.isArray(idxReq.result) ? idxReq.result : [];
          for (const row of rows) addIfValid(row);
        };
        idxReq.onerror = () => {
          errored = true;
        };
      } else if (typeof store.getAll === "function") {
        const allReq = store.getAll();
        allReq.onsuccess = () => {
          const rows = Array.isArray(allReq.result) ? allReq.result : [];
          for (const row of rows) addIfValid(row);
        };
        allReq.onerror = () => {
          errored = true;
        };
      }

      if (typeof wmStore.indexNames?.contains === "function" && wmStore.indexNames.contains("by_uid_resume")) {
        const wmIdxReq = wmStore.index("by_uid_resume").getAll([uid, resumeId]);
        wmIdxReq.onsuccess = () => {
          const rows = Array.isArray(wmIdxReq.result) ? wmIdxReq.result : [];
          for (const row of rows) addWmIfValid(row);
        };
        wmIdxReq.onerror = () => {
          errored = true;
        };
      } else if (typeof wmStore.getAll === "function") {
        const wmAllReq = wmStore.getAll();
        wmAllReq.onsuccess = () => {
          const rows = Array.isArray(wmAllReq.result) ? wmAllReq.result : [];
          for (const row of rows) addWmIfValid(row);
        };
        wmAllReq.onerror = () => {
          errored = true;
        };
      }

      tx.oncomplete = () => {
        if (errored) {
          finish({ status: "error", branches: [], discardedBranches: [], watermarks: [] });
          return;
        }
        if (!isSessionFenceAuthorized(sessionFence, sessionMeta)) {
          finish({ status: "skipped_session", branches: [], discardedBranches: [], watermarks: [] });
          return;
        }
        const all = sortBranchesNewestFirst(Array.from(collected.values()));
        const isSuppressed = (r: LocalResumeDraftRecord) => {
          if (r.discarded === true) return true;
          const wm = watermarksByKey.get(makeDiscardWatermarkKey(r.uid, r.resumeId, r.writerId));
          return isWriteBlockedByWatermark(r, wm);
        };
        finish({
          status: "ok",
          branches: all.filter((r) => !isSuppressed(r)),
          discardedBranches: all.filter((r) => isSuppressed(r)),
          watermarks: Array.from(watermarksByKey.values()),
        });
      };
      tx.onerror = () => finish({ status: "error", branches: [], discardedBranches: [], watermarks: [] });
      tx.onabort = () => finish({ status: "error", branches: [], discardedBranches: [], watermarks: [] });
    } catch {
      finish({ status: "error", branches: [], discardedBranches: [], watermarks: [] });
    }
  });
}

export async function readLocalResumeDraftBranches(
  uid: string,
  resumeId: string
): Promise<LocalResumeDraftRecord[]> {
  const result = await readLocalResumeDraftBranchesDetailed(uid, resumeId);
  return result.branches;
}

export async function readLocalResumeDraft(
  uid: string,
  resumeId: string
): Promise<LocalResumeDraftRecord | null> {
  const branches = await readLocalResumeDraftBranches(uid, resumeId);
  return branches[0] ?? null;
}

export interface BranchDeleteOptions {
  expectedWriterId?: string;
  expectedBaseRevision?: number;
  expectedLocalRevision?: number;
  expectedHash?: string;
  expectedDiscarded?: boolean;
  maxBaseRevision?: number;
}

export type BranchDeleteStatus =
  | "deleted"
  | "not_found"
  | "skipped_modified"
  | "skipped_session"
  | "unavailable"
  | "error";

export interface BranchDeleteResult {
  status: BranchDeleteStatus;
  deletedRecord?: LocalResumeDraftRecord;
}

export function matchesLocalDraftSnapshot(
  existing: LocalResumeDraftRecord,
  uid: string,
  resumeId: string,
  options?: BranchDeleteOptions
): boolean {
  if (existing.uid !== uid || existing.resumeId !== resumeId) return false;
  if (options && "expectedWriterId" in options) {
    if (existing.writerId !== options.expectedWriterId) return false;
  }
  if (typeof options?.expectedBaseRevision === "number") {
    if (existing.baseRevision !== options.expectedBaseRevision) return false;
  }
  if (typeof options?.expectedLocalRevision === "number") {
    const existingLocalRev =
      typeof existing.localRevision === "number" && Number.isFinite(existing.localRevision)
        ? existing.localRevision
        : 0;
    if (existingLocalRev !== options.expectedLocalRevision) return false;
  }
  if (options?.expectedHash !== undefined) {
    if (existing.payloadHash !== options.expectedHash) return false;
  }
  if (typeof options?.expectedDiscarded === "boolean") {
    if (Boolean(existing.discarded) !== options.expectedDiscarded) return false;
  }
  if (
    typeof options?.maxBaseRevision === "number" &&
    existing.baseRevision > options.maxBaseRevision
  ) {
    return false;
  }
  return true;
}

const recordMatchesDeleteSnapshot = matchesLocalDraftSnapshot;

export type DiscardMarkStatus =
  | "marked"
  | "skipped_modified"
  | "skipped_session"
  | "aborted_superseded"
  | "quota"
  | "unavailable"
  | "error";

export interface DiscardTargetSnapshot {
  key: string;
  options: BranchDeleteOptions;
}

/**
 * Atomically transitions exact draft snapshot records to `dirty: false, discarded: true`
 * in-place inside a single IndexedDB readwrite transaction WITHOUT deleting the record or
 * duplicating resume content. Guarantees that even if physical cleanup deletion later fails
 * (e.g. AbortError) or the browser reloads before deletion, the discarded snapshot can never
 * be automatically restored or PATCHed to the server.
 */
export async function markLocalDraftSnapshotsDiscarded(
  uid: string,
  resumeId: string,
  targets: ReadonlyArray<DiscardTargetSnapshot>,
  serverRevision: number,
  canCommitNow?: () => boolean,
  sessionFence?: LocalSessionFence
): Promise<{ status: DiscardMarkStatus; markedKeys: string[] }> {
  if (!uid || !resumeId) return { status: "error", markedKeys: [] };
  if (targets.length === 0) return { status: "marked", markedKeys: [] };

  const opened = await openDraftDb();
  if (opened.status !== "ok") {
    return {
      status: opened.status === "unavailable" ? "unavailable" : "error",
      markedKeys: [],
    };
  }

  const { db } = opened;
  return new Promise<{ status: DiscardMarkStatus; markedKeys: string[] }>((resolve) => {
    let settled = false;
    let outcome: { status: DiscardMarkStatus; markedKeys: string[] } = {
      status: "marked",
      markedKeys: [],
    };
    const finish = (result: { status: DiscardMarkStatus; markedKeys: string[] }) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(result);
    };

    try {
      // Single atomic readwrite transaction checks session_meta, advances discard_watermarks,
      // and marks resume_drafts in-place so stale sessions can never recreate watermarks.
      const hasMetaStore = db.objectStoreNames.contains(SESSION_META_STORE_NAME);
      const txStores = hasMetaStore
        ? [STORE_NAME, WATERMARK_STORE_NAME, SESSION_META_STORE_NAME]
        : [STORE_NAME, WATERMARK_STORE_NAME];
      const tx = db.transaction(txStores, "readwrite");
      const draftStore = tx.objectStore(STORE_NAME);
      const wmStore = tx.objectStore(WATERMARK_STORE_NAME);
      const loadedDrafts = new Map<string, LocalResumeDraftRecord | null>();
      const loadedWms = new Map<string, DiscardWatermarkRecord | null>();
      let sessionMeta: LocalSessionMetaRecord | null = null;
      let remaining = targets.length * 2 + (hasMetaStore ? 1 : 0);
      let aborted = false;

      const abortWith = (status: DiscardMarkStatus) => {
        if (aborted) return;
        aborted = true;
        outcome = { status, markedKeys: [] };
        try {
          tx.abort();
        } catch {
          // ignore abort errors
        }
        finish(outcome);
      };

      const applyWrites = () => {
        if (aborted) return;
        if (!isSessionFenceAuthorized(sessionFence, sessionMeta)) {
          abortWith("skipped_session");
          return;
        }
        if (canCommitNow && !canCommitNow()) {
          abortWith("aborted_superseded");
          return;
        }
        if (hasMetaStore) {
        const metaReq = tx.objectStore(SESSION_META_STORE_NAME).get(SESSION_META_KEY);
        metaReq.onsuccess = () => {
          if (aborted) return;
          sessionMeta = (metaReq.result as LocalSessionMetaRecord | undefined) ?? null;
          remaining -= 1;
          if (remaining === 0) applyWrites();
        };
        metaReq.onerror = () => {
          abortWith(isQuotaError(metaReq.error) ? "quota" : "error");
        };
      }

      for (const target of targets) {
          const existing = loadedDrafts.get(target.key) ?? null;
          if (!existing) continue;
          if (
            !matchesLocalDraftSnapshot(existing, uid, resumeId, {
              ...target.options,
              maxBaseRevision: serverRevision,
            })
          ) {
            abortWith("skipped_modified");
            return;
          }
        }
        const markedKeys: string[] = [];
        const now = Date.now();
        // Deduplicate watermark advancement across targets sharing the same writer key
        // so multiple targets for one writer in a single batch advance monotonically.
        const nextWms = new Map<string, DiscardWatermarkRecord>();
        if (hasMetaStore) {
        const metaReq = tx.objectStore(SESSION_META_STORE_NAME).get(SESSION_META_KEY);
        metaReq.onsuccess = () => {
          if (aborted) return;
          sessionMeta = (metaReq.result as LocalSessionMetaRecord | undefined) ?? null;
          remaining -= 1;
          if (remaining === 0) applyWrites();
        };
        metaReq.onerror = () => {
          abortWith(isQuotaError(metaReq.error) ? "quota" : "error");
        };
      }

      for (const target of targets) {
          const existing = loadedDrafts.get(target.key) ?? null;
          const writerId = normalizeWriterId(existing?.writerId ?? target.options.expectedWriterId);
          const wmKey = makeDiscardWatermarkKey(uid, resumeId, writerId);
          const priorWm = nextWms.get(wmKey) ?? loadedWms.get(target.key) ?? null;
          const targetLocalRev = existing
            ? normalizeRevision(existing.localRevision)
            : normalizeRevision(target.options.expectedLocalRevision);
          const targetBaseRev = existing
            ? normalizeRevision(existing.baseRevision)
            : normalizeRevision(target.options.expectedBaseRevision);
          const targetGen = existing ? normalizeRevision(existing.writerGeneration) : 0;

          const incomingWm: DiscardWatermarkRecord = {
            key: wmKey,
            uid,
            resumeId,
            ...(writerId ? { writerId } : {}),
            writerGeneration: targetGen,
            discardedThroughLocalRevision: targetLocalRev,
            discardedBaseRevision: targetBaseRev,
            discardedAgainstServerRevision: serverRevision,
            recordedAtMs: now,
          };
          nextWms.set(wmKey, advanceDiscardWatermark(priorWm, incomingWm));
        }
        for (const advanced of nextWms.values()) {
          try {
            const wmPutReq = wmStore.put(advanced);
            wmPutReq.onerror = () => {
              abortWith(isQuotaError(wmPutReq.error) ? "quota" : "error");
            };
          } catch (putErr) {
            abortWith(isQuotaError(putErr) ? "quota" : "error");
            return;
          }
        }
        if (hasMetaStore) {
        const metaReq = tx.objectStore(SESSION_META_STORE_NAME).get(SESSION_META_KEY);
        metaReq.onsuccess = () => {
          if (aborted) return;
          sessionMeta = (metaReq.result as LocalSessionMetaRecord | undefined) ?? null;
          remaining -= 1;
          if (remaining === 0) applyWrites();
        };
        metaReq.onerror = () => {
          abortWith(isQuotaError(metaReq.error) ? "quota" : "error");
        };
      }

      for (const target of targets) {
          const existing = loadedDrafts.get(target.key) ?? null;
          if (!existing) continue;
          if (existing.discarded === true && existing.dirty === false) {
            markedKeys.push(target.key);
            continue;
          }
          try {
            const updated: LocalResumeDraftRecord = {
              ...existing,
              dirty: false,
              discarded: true,
              discardedAtMs: now,
              discardedAgainstServerRevision: serverRevision,
            };
            const putReq = draftStore.put(updated);
            markedKeys.push(target.key);
            putReq.onerror = () => {
              abortWith(isQuotaError(putReq.error) ? "quota" : "error");
            };
          } catch (putErr) {
            abortWith(isQuotaError(putErr) ? "quota" : "error");
            return;
          }
        }
        outcome = { status: "marked", markedKeys };
      };

      if (hasMetaStore) {
        const metaReq = tx.objectStore(SESSION_META_STORE_NAME).get(SESSION_META_KEY);
        metaReq.onsuccess = () => {
          if (aborted) return;
          sessionMeta = (metaReq.result as LocalSessionMetaRecord | undefined) ?? null;
          remaining -= 1;
          if (remaining === 0) applyWrites();
        };
        metaReq.onerror = () => {
          abortWith(isQuotaError(metaReq.error) ? "quota" : "error");
        };
      }

      for (const target of targets) {
        const getReq = draftStore.get(target.key);
        getReq.onsuccess = () => {
          if (aborted) return;
          const draftRow = (getReq.result as LocalResumeDraftRecord | undefined) ?? null;
          loadedDrafts.set(target.key, draftRow);
          const wmKey = makeDiscardWatermarkKey(
            uid,
            resumeId,
            draftRow?.writerId ?? target.options.expectedWriterId
          );
          const wmGetReq = wmStore.get(wmKey);
          wmGetReq.onsuccess = () => {
            if (aborted) return;
            loadedWms.set(
              target.key,
              (wmGetReq.result as DiscardWatermarkRecord | undefined) ?? null
            );
            remaining -= 1;
            if (remaining === 0) {
              applyWrites();
            }
          };
          wmGetReq.onerror = () => {
            abortWith(isQuotaError(wmGetReq.error) ? "quota" : "error");
          };
          remaining -= 1;
          if (remaining === 0) {
            applyWrites();
          }
        };
        getReq.onerror = () => {
          abortWith(isQuotaError(getReq.error) ? "quota" : "error");
        };
      }

      tx.oncomplete = () => finish(outcome);
      tx.onerror = () => {
        if (!aborted) {
          finish({
            status: isQuotaError(tx.error) ? "quota" : "error",
            markedKeys: [],
          });
        }
      };
      tx.onabort = () => {
        if (!aborted) {
          finish({
            status: isQuotaError(tx.error) ? "quota" : "error",
            markedKeys: [],
          });
        }
      };
    } catch (err) {
      finish({
        status: isQuotaError(err) ? "quota" : "error",
        markedKeys: [],
      });
    }
  });
}

export async function deleteLocalResumeDraftBranchDetailed(
  uid: string,
  resumeId: string,
  branchKey: string,
  options?: BranchDeleteOptions & { sessionFence?: LocalSessionFence }
): Promise<BranchDeleteResult> {
  if (!uid || !resumeId || !branchKey) return { status: "error" };
  const opened = await openDraftDb();
  if (opened.status !== "ok") {
    return { status: opened.status === "unavailable" ? "unavailable" : "error" };
  }

  const { db } = opened;
  return new Promise<BranchDeleteResult>((resolve) => {
    let settled = false;
    let status: BranchDeleteStatus = "not_found";
    let deletedRecord: LocalResumeDraftRecord | undefined;
    let errored = false;
    const finish = (result: BranchDeleteResult) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(result);
    };

    try {
      // Single readwrite transaction guarantees atomic session-fence + compare-and-delete.
      const hasMetaStore = db.objectStoreNames.contains(SESSION_META_STORE_NAME);
      const txStores = hasMetaStore ? [STORE_NAME, SESSION_META_STORE_NAME] : [STORE_NAME];
      const tx = db.transaction(txStores, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      let existingLoaded = false;
      let metaLoaded = !hasMetaStore;
      let existing: LocalResumeDraftRecord | null = null;
      let sessionMeta: LocalSessionMetaRecord | null = null;

      const maybeDelete = () => {
        if (errored || !existingLoaded || !metaLoaded) return;
        if (!isSessionFenceAuthorized(options?.sessionFence, sessionMeta)) {
          status = "skipped_session";
          return;
        }
        if (!existing) {
          status = "not_found";
          return;
        }
        if (!recordMatchesDeleteSnapshot(existing, uid, resumeId, options)) {
          status = "skipped_modified";
          return;
        }
        const snapshot = existing;
        try {
          const delReq = store.delete(branchKey);
          delReq.onsuccess = () => {
            status = "deleted";
            deletedRecord = snapshot;
          };
          delReq.onerror = () => {
            errored = true;
            finish({ status: "error" });
          };
        } catch {
          errored = true;
          finish({ status: "error" });
        }
      };

      const existingReq = store.get(branchKey);
      existingReq.onsuccess = () => {
        existing = (existingReq.result as LocalResumeDraftRecord | undefined) ?? null;
        existingLoaded = true;
        maybeDelete();
      };
      existingReq.onerror = () => {
        errored = true;
        finish({ status: "error" });
      };

      if (hasMetaStore) {
        const metaReq = tx.objectStore(SESSION_META_STORE_NAME).get(SESSION_META_KEY);
        metaReq.onsuccess = () => {
          sessionMeta = (metaReq.result as LocalSessionMetaRecord | undefined) ?? null;
          metaLoaded = true;
          maybeDelete();
        };
        metaReq.onerror = () => {
          errored = true;
          finish({ status: "error" });
        };
      }

      tx.oncomplete = () =>
        finish(errored ? { status: "error" } : { status, ...(deletedRecord ? { deletedRecord } : {}) });
      tx.onerror = () => finish({ status: "error" });
      tx.onabort = () => finish({ status: "error" });
    } catch {
      finish({ status: "error" });
    }
  });
}

/**
 * Safely restores a previously captured recovery record ONLY when its exact key
 * is currently absent in IndexedDB, guaranteeing it never overwrites a newer
 * branch written concurrently by another tab or editor instance.
 */
export async function restoreLocalResumeDraftIfAbsent(
  record: LocalResumeDraftRecord
): Promise<LocalDraftSaveResult> {
  if (!record?.key || !record.uid || !record.resumeId) {
    return { ok: false, reason: "error" };
  }
  const opened = await openDraftDb();
  if (opened.status !== "ok") {
    return { ok: false, reason: opened.status };
  }
  const { db } = opened;
  return new Promise<LocalDraftSaveResult>((resolve) => {
    let settled = false;
    let outcome: LocalDraftSaveResult = { ok: true, reason: "saved" };
    const finish = (result: LocalDraftSaveResult) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(result);
    };
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const existingReq = store.get(record.key);
      existingReq.onsuccess = () => {
        if (existingReq.result) {
          outcome = { ok: false, reason: "skipped_stale" };
          return;
        }
        try {
          const putReq = store.put(record);
          putReq.onerror = () => {
            finish({ ok: false, reason: isQuotaError(putReq.error) ? "quota" : "error" });
          };
        } catch (putErr) {
          finish({ ok: false, reason: isQuotaError(putErr) ? "quota" : "error" });
        }
      };
      existingReq.onerror = () => {
        finish({ ok: false, reason: isQuotaError(existingReq.error) ? "quota" : "error" });
      };
      tx.oncomplete = () => finish(outcome);
      tx.onerror = () => finish({ ok: false, reason: isQuotaError(tx.error) ? "quota" : "error" });
      tx.onabort = () => finish({ ok: false, reason: isQuotaError(tx.error) ? "quota" : "error" });
    } catch (err) {
      finish({ ok: false, reason: isQuotaError(err) ? "quota" : "error" });
    }
  });
}

export async function deleteLocalResumeDraftBranch(
  uid: string,
  resumeId: string,
  branchKey: string,
  options?: BranchDeleteOptions
): Promise<boolean> {
  const result = await deleteLocalResumeDraftBranchDetailed(uid, resumeId, branchKey, options);
  return result.status === "deleted";
}

export async function deleteLocalResumeDraft(
  uid: string,
  resumeId: string,
  options?: { writerId?: string; expectedHash?: string; maxBaseRevision?: number }
): Promise<boolean> {
  if (!uid || !resumeId) return false;

  const hasGuards =
    options?.expectedHash !== undefined ||
    typeof options?.maxBaseRevision === "number";

  if (options?.writerId || hasGuards) {
    const key = makeKey(uid, resumeId, options?.writerId);
    return deleteLocalResumeDraftBranch(uid, resumeId, key, {
      expectedHash: options?.expectedHash,
      maxBaseRevision: options?.maxBaseRevision,
    });
  }

  // No writerId and no optimistic guards: delete every local branch for this (uid, resumeId)
  // (e.g., when the resume itself is deleted from the account).
  const opened = await openDraftDb();
  if (opened.status !== "ok") return false;

  const { db } = opened;
  const legacyKey = makeKey(uid, resumeId);
  return new Promise<boolean>((resolve) => {
    let settled = false;
    let errored = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(ok);
    };

    try {
      const storeNames = db.objectStoreNames.contains(WATERMARK_STORE_NAME)
        ? [STORE_NAME, WATERMARK_STORE_NAME]
        : [STORE_NAME];
      const tx = db.transaction(storeNames, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(legacyKey);
      if (typeof store.indexNames?.contains === "function" && store.indexNames.contains("by_uid_resume")) {
        const keysReq = store.index("by_uid_resume").getAllKeys([uid, resumeId]);
        keysReq.onsuccess = () => {
          for (const key of keysReq.result ?? []) {
            store.delete(key);
          }
        };
        keysReq.onerror = () => {
          errored = true;
        };
      } else {
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (!cursor) return;
          const record = cursor.value as Partial<LocalResumeDraftRecord> | undefined;
          if (record?.uid === uid && record?.resumeId === resumeId) {
            cursor.delete();
          }
          cursor.continue();
        };
        cursorReq.onerror = () => {
          errored = true;
        };
      }
      if (db.objectStoreNames.contains(WATERMARK_STORE_NAME)) {
        const wmStore = tx.objectStore(WATERMARK_STORE_NAME);
        if (typeof wmStore.indexNames?.contains === "function" && wmStore.indexNames.contains("by_uid_resume")) {
          const wmKeysReq = wmStore.index("by_uid_resume").getAllKeys([uid, resumeId]);
          wmKeysReq.onsuccess = () => {
            for (const key of wmKeysReq.result ?? []) {
              wmStore.delete(key);
            }
          };
          wmKeysReq.onerror = () => {
            errored = true;
          };
        } else if (typeof wmStore.openCursor === "function") {
          const wmCursorReq = wmStore.openCursor();
          wmCursorReq.onsuccess = () => {
            const cursor = wmCursorReq.result;
            if (!cursor) return;
            const wm = cursor.value as Partial<DiscardWatermarkRecord> | undefined;
            if (wm?.uid === uid && wm?.resumeId === resumeId) {
              cursor.delete();
            }
            cursor.continue();
          };
          wmCursorReq.onerror = () => {
            errored = true;
          };
        }
      }
      tx.oncomplete = () => finish(!errored);
      tx.onerror = () => finish(false);
      tx.onabort = () => finish(false);
    } catch {
      finish(false);
    }
  });
}

export async function clearUserLocalDrafts(uid: string): Promise<boolean> {
  if (!uid) return false;
  const opened = await openDraftDb();
  if (opened.status !== "ok") return false;

  const { db } = opened;
  return new Promise<boolean>((resolve) => {
    let settled = false;
    let errored = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(ok);
    };

    try {
      const storeNames = db.objectStoreNames.contains(WATERMARK_STORE_NAME)
        ? [STORE_NAME, WATERMARK_STORE_NAME]
        : [STORE_NAME];
      const tx = db.transaction(storeNames, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      if (typeof store.indexNames?.contains === "function" && store.indexNames.contains("by_uid")) {
        const index = store.index("by_uid");
        const keysReq = index.getAllKeys(uid);
        keysReq.onsuccess = () => {
          for (const key of keysReq.result ?? []) {
            store.delete(key);
          }
        };
        keysReq.onerror = () => {
          errored = true;
        };
      } else {
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (!cursor) return;
          const record = cursor.value as Partial<LocalResumeDraftRecord> | undefined;
          if (
            record?.uid === uid ||
            (typeof cursor.key === "string" && cursor.key.startsWith(`${uid}:`))
          ) {
            cursor.delete();
          }
          cursor.continue();
        };
        cursorReq.onerror = () => {
          errored = true;
        };
      }
      if (db.objectStoreNames.contains(WATERMARK_STORE_NAME)) {
        const wmStore = tx.objectStore(WATERMARK_STORE_NAME);
        if (typeof wmStore.indexNames?.contains === "function" && wmStore.indexNames.contains("by_uid")) {
          const wmKeysReq = wmStore.index("by_uid").getAllKeys(uid);
          wmKeysReq.onsuccess = () => {
            for (const key of wmKeysReq.result ?? []) {
              wmStore.delete(key);
            }
          };
          wmKeysReq.onerror = () => {
            errored = true;
          };
        } else if (typeof wmStore.openCursor === "function") {
          const wmCursorReq = wmStore.openCursor();
          wmCursorReq.onsuccess = () => {
            const cursor = wmCursorReq.result;
            if (!cursor) return;
            const wm = cursor.value as Partial<DiscardWatermarkRecord> | undefined;
            if (
              wm?.uid === uid ||
              (typeof cursor.key === "string" && cursor.key.startsWith(`${uid}:`))
            ) {
              cursor.delete();
            }
            cursor.continue();
          };
          wmCursorReq.onerror = () => {
            errored = true;
          };
        }
      }
      tx.oncomplete = () => finish(!errored);
      tx.onerror = () => finish(false);
      tx.onabort = () => finish(false);
    } catch {
      finish(false);
    }
  });
}

export async function clearAllLocalDrafts(): Promise<boolean> {
  const opened = await openDraftDb();
  if (opened.status !== "ok") return false;

  const { db } = opened;
  return new Promise<boolean>((resolve) => {
    let settled = false;
    let errored = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(ok);
    };

    try {
      const storeNames = db.objectStoreNames.contains(WATERMARK_STORE_NAME)
        ? [STORE_NAME, WATERMARK_STORE_NAME]
        : [STORE_NAME];
      const tx = db.transaction(storeNames, "readwrite");
      const req = tx.objectStore(STORE_NAME).clear();
      req.onerror = () => {
        errored = true;
      };
      if (db.objectStoreNames.contains(WATERMARK_STORE_NAME)) {
        const wmReq = tx.objectStore(WATERMARK_STORE_NAME).clear();
        wmReq.onerror = () => {
          errored = true;
        };
      }
      tx.oncomplete = () => finish(!errored);
      tx.onerror = () => finish(false);
      tx.onabort = () => finish(false);
    } catch {
      finish(false);
    }
  });
}

"use client";

import type { TailoredResume } from "@/types/resume";

const DB_NAME = "rb_workspace_drafts_v1";
const STORE_NAME = "resume_drafts";
const DB_VERSION = 2;
export const LOCAL_DRAFT_SCHEMA_VERSION = 2;

export interface LocalResumeDraftRecord {
  key: string;
  uid: string;
  resumeId: string;
  writerId?: string;
  baseRevision: number;
  lastConfirmedRevision?: number;
  localRevision?: number;
  schemaVersion?: number;
  dirty: boolean;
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
  const d = r.draft as Partial<TailoredResume> | undefined;
  if (!d || typeof d !== "object") return false;
  if (typeof d.id !== "string" || typeof d.title !== "string") return false;
  if (!d.tailored_content || typeof d.tailored_content !== "object") return false;
  return true;
}

export interface LocalDraftSaveResult {
  ok: boolean;
  reason: "saved" | "skipped_stale" | "unavailable" | "quota" | "error";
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

function makeKey(uid: string, resumeId: string, writerId?: string): string {
  return writerId ? `${uid}:${resumeId}:${writerId}` : `${uid}:${resumeId}`;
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
        let store: IDBObjectStore;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
        } else if (request.transaction) {
          store = request.transaction.objectStore(STORE_NAME);
        } else {
          return;
        }
        if (typeof store.indexNames?.contains === "function" && !store.indexNames.contains("by_uid")) {
          store.createIndex("by_uid", "uid", { unique: false });
        }
        if (typeof store.indexNames?.contains === "function" && !store.indexNames.contains("by_uid_resume")) {
          store.createIndex("by_uid_resume", ["uid", "resumeId"], { unique: false });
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

export async function saveLocalResumeDraft(
  uid: string,
  resumeId: string,
  entry: {
    writerId?: string;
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
  const key = makeKey(uid, resumeId, entry.writerId);
  const incomingLocalRev =
    typeof entry.localRevision === "number" && Number.isFinite(entry.localRevision)
      ? entry.localRevision
      : 0;
  const record: LocalResumeDraftRecord = {
    key,
    uid,
    resumeId,
    ...(entry.writerId ? { writerId: entry.writerId } : {}),
    baseRevision: entry.baseRevision,
    lastConfirmedRevision: entry.lastConfirmedRevision ?? entry.baseRevision,
    localRevision: incomingLocalRev,
    schemaVersion: LOCAL_DRAFT_SCHEMA_VERSION,
    dirty: entry.dirty,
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
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const existingReq = store.get(key);

      existingReq.onsuccess = () => {
        const existing =
          (existingReq.result as LocalResumeDraftRecord | undefined) ?? null;
        if (
          existing &&
          existing.uid === uid &&
          existing.resumeId === resumeId &&
          isRecordStale(existing, entry.baseRevision, incomingLocalRev)
        ) {
          outcome = { ok: false, reason: "skipped_stale" };
          return;
        }
        try {
          const putReq = store.put(record);
          putReq.onerror = () => {
            finish({ ok: false, reason: isQuotaError(putReq.error) ? "quota" : "error" });
          };
        } catch (putErr) {
          try {
            tx.abort();
          } catch {
            // ignore abort errors
          }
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

function sortBranchesNewestFirst(records: LocalResumeDraftRecord[]): LocalResumeDraftRecord[] {
  return [...records].sort((a, b) => {
    const tDiff = (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
    if (tDiff !== 0) return tDiff;
    const revDiff = (b.baseRevision ?? 0) - (a.baseRevision ?? 0);
    if (revDiff !== 0) return revDiff;
    return (b.localRevision ?? 0) - (a.localRevision ?? 0);
  });
}

export async function readLocalResumeDraftBranches(
  uid: string,
  resumeId: string
): Promise<LocalResumeDraftRecord[]> {
  if (!uid || !resumeId) return [];
  const opened = await openDraftDb();
  if (opened.status !== "ok") return [];

  const { db } = opened;
  const legacyKey = makeKey(uid, resumeId);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (records: LocalResumeDraftRecord[]) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(records);
    };

    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const collected = new Map<string, LocalResumeDraftRecord>();

      const addIfValid = (raw: unknown) => {
        if (isValidLocalDraftRecord(raw, uid, resumeId)) {
          collected.set(raw.key, raw);
        }
      };

      const legacyReq = store.get(legacyKey);
      legacyReq.onsuccess = () => addIfValid(legacyReq.result);

      if (typeof store.indexNames?.contains === "function" && store.indexNames.contains("by_uid_resume")) {
        const idxReq = store.index("by_uid_resume").getAll([uid, resumeId]);
        idxReq.onsuccess = () => {
          const rows = Array.isArray(idxReq.result) ? idxReq.result : [];
          for (const row of rows) addIfValid(row);
        };
        idxReq.onerror = () => undefined;
      } else if (typeof store.indexNames?.contains === "function" && store.indexNames.contains("by_uid")) {
        const idxReq = store.index("by_uid").getAll(uid);
        idxReq.onsuccess = () => {
          const rows = Array.isArray(idxReq.result) ? idxReq.result : [];
          for (const row of rows) addIfValid(row);
        };
        idxReq.onerror = () => undefined;
      } else if (typeof store.getAll === "function") {
        const allReq = store.getAll();
        allReq.onsuccess = () => {
          const rows = Array.isArray(allReq.result) ? allReq.result : [];
          for (const row of rows) addIfValid(row);
        };
        allReq.onerror = () => undefined;
      }

      tx.oncomplete = () => finish(sortBranchesNewestFirst(Array.from(collected.values())));
      tx.onerror = () => finish([]);
      tx.onabort = () => finish([]);
    } catch {
      finish([]);
    }
  });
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
  maxBaseRevision?: number;
}

export type BranchDeleteStatus =
  | "deleted"
  | "not_found"
  | "skipped_modified"
  | "unavailable"
  | "error";

export interface BranchDeleteResult {
  status: BranchDeleteStatus;
}

function recordMatchesDeleteSnapshot(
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
  if (
    typeof options?.maxBaseRevision === "number" &&
    existing.baseRevision > options.maxBaseRevision
  ) {
    return false;
  }
  return true;
}

export async function deleteLocalResumeDraftBranchDetailed(
  uid: string,
  resumeId: string,
  branchKey: string,
  options?: BranchDeleteOptions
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
    let errored = false;
    const finish = (result: BranchDeleteResult) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(result);
    };

    try {
      // Single readwrite transaction guarantees atomic compare-and-delete.
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const existingReq = store.get(branchKey);
      existingReq.onsuccess = () => {
        const existing =
          (existingReq.result as LocalResumeDraftRecord | undefined) ?? null;
        if (!existing) {
          status = "not_found";
          return;
        }
        if (!recordMatchesDeleteSnapshot(existing, uid, resumeId, options)) {
          status = "skipped_modified";
          return;
        }
        try {
          const delReq = store.delete(branchKey);
          delReq.onsuccess = () => {
            status = "deleted";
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
      existingReq.onerror = () => {
        errored = true;
        finish({ status: "error" });
      };
      tx.oncomplete = () => finish(errored ? { status: "error" } : { status });
      tx.onerror = () => finish({ status: "error" });
      tx.onabort = () => finish({ status: "error" });
    } catch {
      finish({ status: "error" });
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
      const tx = db.transaction(STORE_NAME, "readwrite");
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
      const tx = db.transaction(STORE_NAME, "readwrite");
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
      const tx = db.transaction(STORE_NAME, "readwrite");
      const req = tx.objectStore(STORE_NAME).clear();
      req.onerror = () => {
        errored = true;
      };
      tx.oncomplete = () => finish(!errored);
      tx.onerror = () => finish(false);
      tx.onabort = () => finish(false);
    } catch {
      finish(false);
    }
  });
}

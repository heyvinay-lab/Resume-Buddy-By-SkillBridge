"use client";

import type { ProfileDraft } from "@/components/profile/profile-sections";

const DB_NAME = "rb_profile_drafts_v1";
const STORE_NAME = "profile_drafts";
const DB_VERSION = 1;

export interface LocalProfileDraftRecord {
  uid: string;
  baseUpdatedAt: string | null;
  dirty: boolean;
  payloadHash: string;
  updatedAtMs: number;
  draft: ProfileDraft;
}

export interface LocalProfileDraftSaveResult {
  ok: boolean;
  reason: "saved" | "unavailable" | "quota" | "error";
}

export function isQuotaExceededError(err: unknown): boolean {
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

export function hashProfileDraftPayload(payload: unknown): string {
  const serialized = JSON.stringify(payload);
  let hash = 0x811c9dc5;
  for (let i = 0; i < serialized.length; i += 1) {
    hash ^= serialized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${serialized.length}:${(hash >>> 0).toString(16)}`;
}

function safeClose(db: IDBDatabase) {
  try {
    db.close();
  } catch {
    // ignore close errors
  }
}

function openProfileDraftDb(): Promise<
  { status: "ok"; db: IDBDatabase } | { status: "unavailable" | "error" }
> {
  if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
    return Promise.resolve({ status: "unavailable" });
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "uid" });
        }
      };
      req.onsuccess = () => {
        try {
          req.result.onversionchange = () => safeClose(req.result);
        } catch {
          // ignore readonly
        }
        resolve({ status: "ok", db: req.result });
      };
      req.onerror = () => resolve({ status: "error" });
      req.onblocked = () => resolve({ status: "error" });
    } catch {
      resolve({ status: "error" });
    }
  });
}

export async function saveLocalProfileDraft(
  uid: string,
  entry: {
    baseUpdatedAt: string | null;
    dirty: boolean;
    payloadHash: string;
    draft: ProfileDraft;
  }
): Promise<LocalProfileDraftSaveResult> {
  if (!uid) return { ok: false, reason: "error" };
  const opened = await openProfileDraftDb();
  if (opened.status !== "ok") {
    return { ok: false, reason: opened.status };
  }

  const { db } = opened;
  const record: LocalProfileDraftRecord = {
    uid,
    baseUpdatedAt: entry.baseUpdatedAt,
    dirty: entry.dirty,
    payloadHash: entry.payloadHash,
    updatedAtMs: Date.now(),
    draft: entry.draft,
  };

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: LocalProfileDraftSaveResult) => {
      if (settled) return;
      settled = true;
      safeClose(db);
      resolve(result);
    };

    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const req = tx.objectStore(STORE_NAME).put(record);
      req.onerror = () =>
        finish({
          ok: false,
          reason: isQuotaExceededError(req.error) ? "quota" : "error",
        });
      tx.oncomplete = () => finish({ ok: true, reason: "saved" });
      tx.onerror = () =>
        finish({
          ok: false,
          reason: isQuotaExceededError(tx.error) ? "quota" : "error",
        });
      tx.onabort = () =>
        finish({
          ok: false,
          reason: isQuotaExceededError(tx.error) ? "quota" : "error",
        });
    } catch (err) {
      finish({ ok: false, reason: isQuotaExceededError(err) ? "quota" : "error" });
    }
  });
}

export async function readLocalProfileDraft(
  uid: string
): Promise<LocalProfileDraftRecord | null> {
  if (!uid) return null;
  const opened = await openProfileDraftDb();
  if (opened.status !== "ok") return null;

  const { db } = opened;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: LocalProfileDraftRecord | null) => {
      if (settled) return;
      settled = true;
      safeClose(db);
      resolve(value);
    };

    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(uid);
      req.onsuccess = () => {
        const rec = (req.result as LocalProfileDraftRecord | undefined) ?? null;
        finish(rec && rec.uid === uid ? rec : null);
      };
      req.onerror = () => finish(null);
      tx.oncomplete = () => safeClose(db);
      tx.onerror = () => finish(null);
      tx.onabort = () => finish(null);
    } catch {
      finish(null);
    }
  });
}

export async function clearUserLocalProfileDraft(uid: string): Promise<boolean> {
  if (!uid) return false;
  const opened = await openProfileDraftDb();
  if (opened.status !== "ok") return false;

  const { db } = opened;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      safeClose(db);
      resolve(ok);
    };

    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const req = tx.objectStore(STORE_NAME).delete(uid);
      req.onerror = () => finish(false);
      tx.oncomplete = () => finish(true);
      tx.onerror = () => finish(false);
      tx.onabort = () => finish(false);
    } catch {
      finish(false);
    }
  });
}

export async function clearAllLocalProfileDrafts(): Promise<boolean> {
  const opened = await openProfileDraftDb();
  if (opened.status !== "ok") return false;

  const { db } = opened;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      safeClose(db);
      resolve(ok);
    };

    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const req = tx.objectStore(STORE_NAME).clear();
      req.onerror = () => finish(false);
      tx.oncomplete = () => finish(true);
      tx.onerror = () => finish(false);
      tx.onabort = () => finish(false);
    } catch {
      finish(false);
    }
  });
}

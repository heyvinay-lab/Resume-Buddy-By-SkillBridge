/**
 * Local-first IndexedDB persistence for V1 Onboarding drafts.
 * Strictly keyed by Firebase `uid`, never uses `localStorage`, and never
 * stores auth tokens or passwords.
 */

import type { OnboardingDraftState } from "../schemas/onboardingSchema";

const DB_NAME = "rb_onboarding_drafts_v1";
const STORE_NAME = "onboarding_drafts";
const DB_VERSION = 1;

function attachAutoClose(db: IDBDatabase) {
  try {
    db.onversionchange = () => {
      try {
        db.close();
      } catch {
        // ignore close errors
      }
    };
  } catch {
    // ignore environments where onversionchange is readonly
  }
}

function safeCloseDb(db: IDBDatabase) {
  try {
    db.close();
  } catch {
    // ignore close errors
  }
}

function openOnboardingDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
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
        attachAutoClose(req.result);
        resolve(req.result);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readOnboardingDraft(
  uid: string
): Promise<OnboardingDraftState | null> {
  if (!uid) return null;
  const db = await openOnboardingDb();
  if (!db) return null;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: OnboardingDraftState | null) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(value);
    };

    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(uid);
      req.onsuccess = () => {
        const record = req.result as OnboardingDraftState | undefined;
        if (!record || record.uid !== uid || record.schemaVersion !== 1) {
          finish(null);
          return;
        }
        finish(record);
      };
      req.onerror = () => finish(null);
      tx.oncomplete = () => safeCloseDb(db);
      tx.onerror = () => finish(null);
      tx.onabort = () => finish(null);
    } catch {
      finish(null);
    }
  });
}

export interface OnboardingDraftSaveResult {
  ok: boolean;
  reason: "saved" | "quota" | "unavailable" | "error";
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

export async function writeOnboardingDraftDetailed(
  draft: OnboardingDraftState
): Promise<OnboardingDraftSaveResult> {
  if (!draft.uid) return { ok: false, reason: "error" };
  const db = await openOnboardingDb();
  if (!db) return { ok: false, reason: "unavailable" };

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: OnboardingDraftSaveResult) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
      resolve(result);
    };

    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const req = tx.objectStore(STORE_NAME).put({
        ...draft,
        uid: draft.uid,
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
      });
      req.onerror = () =>
        finish({ ok: false, reason: isQuotaError(req.error) ? "quota" : "error" });
      tx.oncomplete = () => finish({ ok: true, reason: "saved" });
      tx.onerror = () =>
        finish({ ok: false, reason: isQuotaError(tx.error) ? "quota" : "error" });
      tx.onabort = () =>
        finish({ ok: false, reason: isQuotaError(tx.error) ? "quota" : "error" });
    } catch (err) {
      finish({ ok: false, reason: isQuotaError(err) ? "quota" : "error" });
    }
  });
}

export async function writeOnboardingDraft(
  draft: OnboardingDraftState
): Promise<boolean> {
  const res = await writeOnboardingDraftDetailed(draft);
  return res.ok;
}

export async function clearUserOnboardingDraft(uid: string): Promise<boolean> {
  if (!uid) return false;
  const db = await openOnboardingDb();
  if (!db) return false;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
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

export async function clearAllOnboardingDrafts(): Promise<boolean> {
  const db = await openOnboardingDb();
  if (!db) return false;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      safeCloseDb(db);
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

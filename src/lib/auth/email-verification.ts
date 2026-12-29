export const EMAIL_VERIFICATION_COOLDOWN_SECONDS = 60;
export const EMAIL_VERIFICATION_COOLDOWN_MS =
  EMAIL_VERIFICATION_COOLDOWN_SECONDS * 1000;
export const EMAIL_VERIFICATION_STORAGE_PREFIX = "rb-email-verify-sent-at:";
export const EMAIL_VERIFICATION_DISMISS_PREFIX = "rb-email-verify-dismissed:";

function getCooldownStorageKey(uid: string): string {
  return `${EMAIL_VERIFICATION_STORAGE_PREFIX}${uid}`;
}

function getDismissStorageKey(uid: string): string {
  return `${EMAIL_VERIFICATION_DISMISS_PREFIX}${uid}`;
}

/**
 * Returns remaining resend cooldown in whole seconds (0..60).
 * Reads only a numeric epoch timestamp; stores zero email or personal data.
 */
export function getRemainingVerificationCooldown(
  uid: string | null | undefined,
  nowMs = Date.now()
): number {
  if (!uid || typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(getCooldownStorageKey(uid));
    if (!raw) return 0;
    const sentAtMs = Number(raw);
    if (!Number.isFinite(sentAtMs) || sentAtMs <= 0) return 0;
    const elapsed = nowMs - sentAtMs;
    if (elapsed < 0) return EMAIL_VERIFICATION_COOLDOWN_SECONDS;
    const remainingMs = EMAIL_VERIFICATION_COOLDOWN_MS - elapsed;
    return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
  } catch {
    return 0;
  }
}

export function recordVerificationEmailSent(
  uid: string | null | undefined,
  nowMs = Date.now()
): void {
  if (!uid || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getCooldownStorageKey(uid), String(nowMs));
  } catch {
    // Ignore storage quota or restricted browser contexts.
  }
}

export function clearVerificationEmailCooldown(
  uid: string | null | undefined
): void {
  if (!uid || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(getCooldownStorageKey(uid));
  } catch {
    // Ignore storage access errors.
  }
}

export function isVerificationNoticeDismissed(
  uid: string | null | undefined
): boolean {
  if (!uid || typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(getDismissStorageKey(uid)) === "1";
  } catch {
    return false;
  }
}

export function dismissVerificationNotice(
  uid: string | null | undefined
): void {
  if (!uid || typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(getDismissStorageKey(uid), "1");
  } catch {
    // Ignore storage access errors.
  }
}

export function clearVerificationNoticeDismissal(
  uid: string | null | undefined
): void {
  if (!uid || typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(getDismissStorageKey(uid));
  } catch {
    // Ignore storage access errors.
  }
}

/**
 * Determines whether the user should see email verification reminders.
 * Never flags anonymous users, users without an email, or already-verified accounts
 * (including Google accounts). Non-blocking by design so existing accounts keep working.
 */
export function needsEmailVerification(params: {
  email: string | null | undefined;
  emailVerified: boolean;
  isAnonymous: boolean;
}): boolean {
  return Boolean(params.email && !params.isAnonymous && !params.emailVerified);
}

/**
 * Masks an email address for ambient UI display (e.g. "vinay@example.com" -> "v***y@example.com")
 * while keeping the underlying Firebase Auth email unchanged.
 */
export function maskEmailAddress(email: string | null | undefined): string {
  const trimmed = email?.trim() ?? "";
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 0 || atIndex === trimmed.length - 1) {
    return "your email";
  }
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  if (local.length === 1) {
    return `*@${domain}`;
  }
  if (local.length === 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

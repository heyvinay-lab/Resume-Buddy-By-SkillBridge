export const GOOGLE_GSI_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
export const ONE_TAP_COOLDOWN_KEY = "rb:one-tap-cooldown-until";
export const ONE_TAP_SIGNOUT_COOLDOWN_MS = 60_000;
export const ONE_TAP_DISMISS_COOLDOWN_MS = 10 * 60_000;

export interface GoogleCredentialResponse {
  credential?: string;
  select_by?: string;
}

export interface GooglePromptMomentNotification {
  isDisplayed?: () => boolean;
  isNotDisplayed?: () => boolean;
  getNotDisplayedReason?: () => string;
  isSkippedMoment?: () => boolean;
  getSkippedReason?: () => string;
  isDismissedMoment?: () => boolean;
  getDismissedReason?: () => string;
}

interface GoogleIdInitializeConfig {
  client_id: string;
  callback: (response: GoogleCredentialResponse) => void;
  nonce?: string;
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
  context?: "signin" | "signup" | "use";
  itp_support?: boolean;
  use_fedcm_for_prompt?: boolean;
}

export interface GoogleAccountsId {
  initialize: (config: GoogleIdInitializeConfig) => void;
  prompt: (momentListener?: (notification: GooglePromptMomentNotification) => void) => void;
  cancel: () => void;
  disableAutoSelect: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

const GOOGLE_CLIENT_ID_PATTERN = /^[a-zA-Z0-9._-]+\.apps\.googleusercontent\.com$/;

export function getGoogleOneTapClientId(
  rawValue: string | undefined = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
): string | null {
  if (!rawValue) return null;
  const trimmed = rawValue.trim();
  if (!trimmed || /^your[-_]|placeholder|example/i.test(trimmed)) {
    return null;
  }
  return GOOGLE_CLIENT_ID_PATTERN.test(trimmed) ? trimmed : null;
}

export interface OneTapEligibilityInput {
  clientId: string | null;
  isConfigured: boolean;
  loading: boolean;
  hasUser: boolean;
  isEmulator: boolean;
  disabled?: boolean;
  cooldownUntil?: number;
  now?: number;
}

export function shouldInitializeGoogleOneTap({
  clientId,
  isConfigured,
  loading,
  hasUser,
  isEmulator,
  disabled = false,
  cooldownUntil = 0,
  now = Date.now(),
}: OneTapEligibilityInput): boolean {
  if (disabled || !clientId || !isConfigured || loading || hasUser || isEmulator) {
    return false;
  }
  return now >= cooldownUntil;
}

export function readOneTapCooldownUntil(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.sessionStorage.getItem(ONE_TAP_COOLDOWN_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function setOneTapCooldown(durationMs: number): void {
  if (typeof window === "undefined" || durationMs <= 0) return;
  try {
    window.sessionStorage.setItem(ONE_TAP_COOLDOWN_KEY, String(Date.now() + durationMs));
  } catch {
    // Ignore storage errors in private browsing modes.
  }
}

export function clearOneTapCooldown(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(ONE_TAP_COOLDOWN_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function cancelGoogleOneTapPrompt(): void {
  if (typeof window === "undefined") return;
  try {
    window.google?.accounts?.id?.cancel?.();
  } catch {
    // Ignore GIS cancellation errors when not initialized.
  }
}

export function disableGoogleOneTapAutoSelect(): void {
  if (typeof window === "undefined") return;
  try {
    window.google?.accounts?.id?.disableAutoSelect?.();
  } catch {
    // Ignore GIS errors when script is unloaded.
  }
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function generateOneTapNonce(): Promise<{
  rawNonce: string;
  hashedNonce: string;
} | null> {
  if (typeof window === "undefined" || !window.crypto?.getRandomValues || !window.crypto?.subtle) {
    return null;
  }
  try {
    const rawBytes = new Uint8Array(16);
    window.crypto.getRandomValues(rawBytes);
    const rawNonce = bytesToHex(rawBytes);
    const encoded = new TextEncoder().encode(rawNonce);
    const digest = await window.crypto.subtle.digest("SHA-256", encoded);
    return { rawNonce, hashedNonce: bytesToHex(new Uint8Array(digest)) };
  } catch {
    return null;
  }
}

let gsiLoadPromise: Promise<GoogleAccountsId> | null = null;

export function loadGoogleOneTapScript(): Promise<GoogleAccountsId> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google One Tap requires a browser environment."));
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google.accounts.id);
  }
  if (gsiLoadPromise) {
    return gsiLoadPromise;
  }

  gsiLoadPromise = new Promise<GoogleAccountsId>((resolve, reject) => {
    const resolveLoaded = () => {
      const api = window.google?.accounts?.id;
      if (api) {
        resolve(api);
      } else {
        gsiLoadPromise = null;
        reject(new Error("Google One Tap SDK loaded without accounts.id."));
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GOOGLE_GSI_SCRIPT_SRC}"]`
    );
    if (existing) {
      existing.addEventListener("load", resolveLoaded, { once: true });
      existing.addEventListener(
        "error",
        () => {
          gsiLoadPromise = null;
          reject(new Error("Failed to load Google One Tap SDK."));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = GOOGLE_GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = resolveLoaded;
    script.onerror = () => {
      gsiLoadPromise = null;
      reject(new Error("Failed to load Google One Tap SDK."));
    };
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

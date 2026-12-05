export const AUTH_HINT_STORAGE_KEY = "rb-auth-hint";
const AUTH_HINT_EVENT = "rb:auth-hint";

export function readAuthHint(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(AUTH_HINT_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeAuthHint(signedIn: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (signedIn) {
      window.localStorage.setItem(AUTH_HINT_STORAGE_KEY, "1");
    } else {
      window.localStorage.removeItem(AUTH_HINT_STORAGE_KEY);
    }
    window.dispatchEvent(new Event(AUTH_HINT_EVENT));
  } catch {
    // Ignore storage failures
  }
}

export function subscribeAuthHint(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === AUTH_HINT_STORAGE_KEY || event.key === null) {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(AUTH_HINT_EVENT, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(AUTH_HINT_EVENT, listener);
  };
}

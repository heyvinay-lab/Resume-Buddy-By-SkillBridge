export const PERF_MARKS = {
  navigationStart: "navigation-start",
  appBootstrap: "application-bootstrap",
  hydrationStart: "react-hydration-start",
  hydrationComplete: "react-hydration-complete",
  firebaseInitStart: "firebase-initialization-start",
  firebaseInitComplete: "firebase-initialization-complete",
  authResolutionStart: "auth-state-resolution-start",
  authResolutionComplete: "auth-state-resolution-complete",
  userIdentityAvailable: "user-identity-available",
  tokenRequestStart: "token-request-start",
  tokenRequestComplete: "token-request-complete",
  dashboardMounted: "dashboard-mounted",
  resumeQueryEnabled: "resume-query-enabled",
  resumeRequestStart: "resume-request-start",
  resumeResponseReceived: "resume-response-received",
  resumeDataParsed: "resume-data-parsed",
  resumeCardsRendered: "resume-cards-rendered",
  dashboardInteractive: "dashboard-interactive",
} as const;

const recordedOnce = new Set<string>();

/** Records a browser User Timing mark safely (no-op in SSR or unsupported runtimes). */
export function markPerf(name: string, options?: { once?: boolean }): void {
  if (typeof window === "undefined" || typeof performance === "undefined" || typeof performance.mark !== "function") {
    return;
  }
  if (options?.once && recordedOnce.has(name)) {
    return;
  }
  try {
    if (options?.once) {
      recordedOnce.add(name);
    }
    performance.mark(name);
  } catch {
    // Ignore User Timing quota/environment errors
  }
}

/** Records a browser User Timing measure safely between two marks when both exist. */
export function measurePerf(name: string, startMark: string, endMark?: string): void {
  if (typeof window === "undefined" || typeof performance === "undefined" || typeof performance.measure !== "function") {
    return;
  }
  try {
    if (performance.getEntriesByName(startMark, "mark").length === 0) return;
    if (endMark && performance.getEntriesByName(endMark, "mark").length === 0) return;
    performance.measure(name, startMark, endMark);
  } catch {
    // Ignore missing marks cleanly
  }
}

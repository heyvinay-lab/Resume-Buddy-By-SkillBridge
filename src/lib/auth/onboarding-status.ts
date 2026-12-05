import { resolveSignInReturn, resolveValidTemplateId } from "@/lib/auth/return-path";

const DISMISS_KEY_PREFIX = "rb_onboarding_dismissed_";
const LEGACY_SESSION_KEY_PREFIX = "rb_onboarding_skipped_";

export function readOnboardingDismissed(uid: string | null | undefined): boolean {
  if (!uid || typeof window === "undefined") return false;
  try {
    if (window.localStorage.getItem(`${DISMISS_KEY_PREFIX}${uid}`) === "1") {
      return true;
    }
    return window.sessionStorage.getItem(`${LEGACY_SESSION_KEY_PREFIX}${uid}`) === "1";
  } catch {
    return false;
  }
}

export function writeOnboardingDismissed(
  uid: string | null | undefined,
  dismissed: boolean
): void {
  if (!uid || typeof window === "undefined") return;
  try {
    if (dismissed) {
      window.localStorage.setItem(`${DISMISS_KEY_PREFIX}${uid}`, "1");
      window.sessionStorage.setItem(`${LEGACY_SESSION_KEY_PREFIX}${uid}`, "1");
    } else {
      window.localStorage.removeItem(`${DISMISS_KEY_PREFIX}${uid}`);
      window.sessionStorage.removeItem(`${LEGACY_SESSION_KEY_PREFIX}${uid}`);
    }
  } catch {
    // Ignore browser storage limits
  }
}

/**
 * Resolves where an authenticated user should land after signing in or up:
 * - Brand-new users (`needsOnboarding && !dismissedLocally`) land in `/onboarding`
 *   (carrying any chosen `?template=` forward cleanly), except explicit
 *   deep-mode URLs such as `/create?mode=blank`.
 * - Returning or dismissed users bypass onboarding straight to `safeTarget`.
 */
export function decidePostAuthRoute(params: {
  intendedPath?: unknown;
  needsOnboarding: boolean;
  dismissedLocally?: boolean;
}): string {
  const safeTarget = resolveSignInReturn(params.intendedPath);
  const effectiveNeedsOnboarding =
    params.needsOnboarding && !params.dismissedLocally;

  if (!effectiveNeedsOnboarding) {
    return safeTarget === "/onboarding" ? "/dashboard" : safeTarget;
  }

  let parsed: URL;
  try {
    parsed = new URL(safeTarget, "https://resumebuddy.local");
  } catch {
    return "/onboarding";
  }

  // Allow explicit deep creation modes like `/create?mode=blank` or `/resumes/<id>`
  if (
    (parsed.pathname === "/create" && parsed.searchParams.has("mode")) ||
    parsed.pathname.startsWith("/resumes/") ||
    parsed.pathname === "/settings"
  ) {
    return safeTarget;
  }

  const tpl = resolveValidTemplateId(parsed.searchParams.get("template"));
  return tpl ? `/onboarding?template=${tpl}` : "/onboarding";
}

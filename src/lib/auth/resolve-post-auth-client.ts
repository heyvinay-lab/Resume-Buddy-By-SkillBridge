"use client";

import { fetchOnboardingStatus } from "@/lib/api/client";
import {
  decidePostAuthRoute,
  readOnboardingDismissed,
  writeOnboardingDismissed,
} from "@/lib/auth/onboarding-status";
import { isFirebaseClientConfigured } from "@/lib/firebase/config";

async function getFirebaseClientAuth() {
  const mod = await import("@/lib/firebase/client");
  return mod.getFirebaseClientAuth();
}

import { resolveSignInReturn } from "@/lib/auth/return-path";

function requiresOnboardingLookup(safeTarget: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(safeTarget, "https://resumebuddy.local");
  } catch {
    return true;
  }

  // Deep creation / resume / settings routes always resolve straight to their target
  // regardless of onboarding status — skip unnecessary /api/onboarding network hop.
  if (
    (parsed.pathname === "/create" && parsed.searchParams.has("mode")) ||
    parsed.pathname.startsWith("/resumes/") ||
    parsed.pathname === "/settings" ||
    parsed.pathname === "/onboarding"
  ) {
    return false;
  }
  return true;
}

export async function resolvePostAuthDestination(
  intendedPath?: string
): Promise<string> {
  const uid = isFirebaseClientConfigured()
    ? (await getFirebaseClientAuth()).currentUser?.uid
    : undefined;
  const dismissedLocally = readOnboardingDismissed(uid);
  const safeTarget = resolveSignInReturn(intendedPath);

  if (dismissedLocally || !requiresOnboardingLookup(safeTarget)) {
    return decidePostAuthRoute({
      intendedPath: safeTarget,
      needsOnboarding: false,
      dismissedLocally,
    });
  }

  try {
    const status = await fetchOnboardingStatus(undefined, undefined, {
      summaryOnly: true,
      uid,
    });
    if (status.dismissed && uid) {
      writeOnboardingDismissed(uid, true);
    }
    return decidePostAuthRoute({
      intendedPath: safeTarget,
      needsOnboarding: status.needs_onboarding,
      dismissedLocally,
    });
  } catch {
    return decidePostAuthRoute({
      intendedPath: safeTarget,
      needsOnboarding: false,
      dismissedLocally,
    });
  }
}

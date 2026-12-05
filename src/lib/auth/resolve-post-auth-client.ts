"use client";

import { fetchOnboardingStatus } from "@/lib/api/client";
import {
  decidePostAuthRoute,
  readOnboardingDismissed,
  writeOnboardingDismissed,
} from "@/lib/auth/onboarding-status";
import { getFirebaseClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";

export async function resolvePostAuthDestination(
  intendedPath?: string
): Promise<string> {
  const uid = isFirebaseClientConfigured()
    ? getFirebaseClientAuth().currentUser?.uid
    : undefined;
  const dismissedLocally = readOnboardingDismissed(uid);

  try {
    const status = await fetchOnboardingStatus();
    if (status.dismissed && uid) {
      writeOnboardingDismissed(uid, true);
    }
    return decidePostAuthRoute({
      intendedPath,
      needsOnboarding: status.needs_onboarding,
      dismissedLocally,
    });
  } catch {
    return decidePostAuthRoute({
      intendedPath,
      needsOnboarding: false,
      dismissedLocally,
    });
  }
}

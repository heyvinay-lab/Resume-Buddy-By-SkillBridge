"use client";

import { useSyncExternalStore } from "react";
import { useOptionalAuth } from "@/components/auth/AuthProvider";
import { readAuthHint, subscribeAuthHint } from "@/lib/auth/session-hint";

export const UNAUTH_TAILORING_HEADING =
  "See how role tailoring works before you sign in";
export const AUTH_TAILORING_HEADING = "See how resume tailoring works";

/**
 * Switches the tailoring demo heading cleanly for signed-in members while
 * keeping SSR and unauthenticated initial paint stable.
 */
export function HomeTailoringHeading() {
  const auth = useOptionalAuth();
  const hasSessionHint = useSyncExternalStore(
    subscribeAuthHint,
    readAuthHint,
    () => false
  );

  const isAuthenticated = Boolean(auth?.user) || hasSessionHint;

  return (
    <>{isAuthenticated ? AUTH_TAILORING_HEADING : UNAUTH_TAILORING_HEADING}</>
  );
}

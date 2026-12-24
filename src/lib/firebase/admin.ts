import "server-only";

import type { App } from "firebase-admin/app";
import type { Auth, DecodedIdToken } from "firebase-admin/auth";
import { getFirebaseAdminEnv } from "@/lib/config/env";
import { getActiveServerTimer, type ServerTimer } from "@/lib/perf/server-timing";

export class FirebaseAdminConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FirebaseAdminConfigError";
  }
}

async function getFirebaseAdminApp(): Promise<App> {
  const { cert, getApps, initializeApp } = await import("firebase-admin/app");
  const existingApps = getApps();
  if (existingApps.length > 0) {
    return existingApps[0];
  }

  const { projectId, clientEmail, privateKey } = getFirebaseAdminEnv();
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.VERCEL !== "1" && projectId?.startsWith("demo-")) {
    return initializeApp({ projectId });
  }
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST || !projectId || !clientEmail || !privateKey) {
    throw new FirebaseAdminConfigError(
      "Firebase Admin credentials are not configured on the server."
    );
  }

  return initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey,
    }),
  });
}

export async function getFirebaseAdminAuth(): Promise<Auth> {
  const [{ getAuth }, app] = await Promise.all([
    import("firebase-admin/auth"),
    getFirebaseAdminApp(),
  ]);
  return getAuth(app);
}

export interface VerifyIdTokenOptions {
  checkRevoked?: boolean;
  timer?: ServerTimer;
}

function resolveVerifyArgs(
  optionsOrTimer?: ServerTimer | VerifyIdTokenOptions
): { checkRevoked: boolean; timer: ServerTimer | undefined } {
  if (
    optionsOrTimer &&
    typeof optionsOrTimer === "object" &&
    ("checkRevoked" in optionsOrTimer || "timer" in optionsOrTimer) &&
    typeof (optionsOrTimer as ServerTimer).time !== "function"
  ) {
    const opts = optionsOrTimer as VerifyIdTokenOptions;
    return {
      checkRevoked: opts.checkRevoked === true,
      timer: opts.timer ?? getActiveServerTimer(),
    };
  }
  return {
    checkRevoked: false,
    timer: (optionsOrTimer as ServerTimer | undefined) ?? getActiveServerTimer(),
  };
}

export async function verifyFirebaseIdToken(
  idToken: string,
  optionsOrTimer?: ServerTimer | VerifyIdTokenOptions
): Promise<DecodedIdToken> {
  const { checkRevoked, timer } = resolveVerifyArgs(optionsOrTimer);
  const auth = timer
    ? await timer.time("fb_admin_init", () => getFirebaseAdminAuth())
    : await getFirebaseAdminAuth();
  return timer
    ? timer.time("token_verify", () => auth.verifyIdToken(idToken, checkRevoked))
    : auth.verifyIdToken(idToken, checkRevoked);
}

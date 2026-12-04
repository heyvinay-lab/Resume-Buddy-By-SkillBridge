import "server-only";

import type { App } from "firebase-admin/app";
import type { Auth, DecodedIdToken } from "firebase-admin/auth";
import { getFirebaseAdminEnv } from "@/lib/config/env";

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

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<DecodedIdToken> {
  const auth = await getFirebaseAdminAuth();
  return auth.verifyIdToken(idToken, true);
}

import "server-only";

import type { DecodedIdToken } from "firebase-admin/auth";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  FirebaseAdminConfigError,
  verifyFirebaseIdToken,
} from "@/lib/firebase/admin";
import {
  ensureUserProfile,
  SupabaseConfigError,
} from "@/lib/supabase/server";
import type { Profile } from "@/types/resume";
import { enforceQuota, QuotaError } from "@/lib/security/quota";

export interface AuthenticatedUser {
  uid: string;
  email: string | null;
  name: string | null;
  isGuest: boolean;
  profile: Profile;
}

export class AuthError extends Error {
  readonly status: number;

  constructor(message: string, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export class HttpError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) {
    return null;
  }

  const [scheme, ...rest] = authHeader.trim().split(/\s+/);
  if (!scheme || scheme.toLowerCase() !== "bearer") {
    return null;
  }

  const token = rest.join(" ").trim();
  return token.length > 0 && token.length <= 8192 && !/\s/.test(token) ? token : null;
}

export interface VerifyRequestDeps {
  verifyToken?: (token: string) => Promise<DecodedIdToken>;
  syncProfile?: (input: {
    uid: string;
    email: string | null;
    fullName: string | null;
    isGuest: boolean;
  }) => Promise<Profile>;
}

/**
 * Verifies the Firebase ID token from `Authorization: Bearer <token>` and
 * ensures the user has a synchronized row in `public.profiles`.
 * Optional `deps` parameter enables deterministic unit testing of auth guards.
 */
export async function verifyAuthenticatedRequest(
  request: Request,
  deps: VerifyRequestDeps = {}
): Promise<AuthenticatedUser> {
  if (!deps.verifyToken) await enforceQuota(request, "auth");
  const token = extractBearerToken(request);
  if (!token) {
    throw new AuthError("Missing or malformed Authorization Bearer token.", 401);
  }

  const verifyToken = deps.verifyToken ?? verifyFirebaseIdToken;
  const syncProfile = deps.syncProfile ?? ensureUserProfile;

  let decoded: DecodedIdToken;
  try {
    decoded = await verifyToken(token);
  } catch (error) {
    if (error instanceof FirebaseAdminConfigError) {
      throw error;
    }
    throw new AuthError("Invalid or expired Firebase authentication token.", 401);
  }

  const signInProvider = decoded.firebase?.sign_in_provider;
  const isGuest = signInProvider === "anonymous";
  const email = typeof decoded.email === "string" ? decoded.email : null;
  const name = typeof decoded.name === "string" ? decoded.name : null;

  if (!deps.syncProfile) await enforceQuota(request, "api", { uid: decoded.uid, isGuest });

  const profile = await syncProfile({
    uid: decoded.uid,
    email,
    fullName: name,
    isGuest,
  });

  return {
    uid: decoded.uid,
    email,
    name,
    isGuest,
    profile,
  };
}

export function apiErrorResponse(error: unknown): NextResponse {
  if (error instanceof QuotaError) {
    return NextResponse.json({ error: error.message }, {
      status: 429, headers: { "Retry-After": String(error.retryAfter) },
    });
  }

  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        details: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  if (
    error instanceof FirebaseAdminConfigError ||
    error instanceof SupabaseConfigError
  ) {
    console.error("[API] Integration unavailable.");
    return NextResponse.json(
      { error: "Server integration is not configured yet." },
      { status: 503 }
    );
  }

  console.error("[API] Unexpected failure.");
  return NextResponse.json(
    { error: "An unexpected server error occurred." },
    { status: 500 }
  );
}

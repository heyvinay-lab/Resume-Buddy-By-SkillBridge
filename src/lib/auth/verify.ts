import "server-only";

import type { DecodedIdToken } from "firebase-admin/auth";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  FirebaseAdminConfigError,
  verifyFirebaseIdToken,
} from "@/lib/firebase/admin";
import {
  AccountRetiredError,
  ensureUserProfile,
  SupabaseConfigError,
} from "@/lib/supabase/server";
import type { Profile } from "@/types/resume";
import { enforceQuota, QuotaError } from "@/lib/security/quota";
import { getActiveServerTimer, type ServerTimer } from "@/lib/perf/server-timing";

export interface AuthenticatedUser {
  uid: string;
  email: string | null;
  name: string | null;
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
    includeProfile?: boolean;
  }) => Promise<Profile>;
  includeProfile?: boolean;
  checkRevoked?: boolean;
  timer?: ServerTimer;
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
  const timer = deps.timer ?? getActiveServerTimer();
  const token = extractBearerToken(request);
  if (!token) {
    if (!deps.verifyToken) {
      await (timer ? timer.time("auth_quota", () => enforceQuota(request, "auth")) : enforceQuota(request, "auth"));
    }
    throw new AuthError("Please sign in to continue.", 401);
  }

  const verifyToken =
    deps.verifyToken ??
    ((jwt: string) =>
      verifyFirebaseIdToken(jwt, {
        timer,
        checkRevoked: deps.checkRevoked,
      }));
  const syncProfile = deps.syncProfile ?? ensureUserProfile;

  let decoded: DecodedIdToken;
  try {
    decoded = await verifyToken(token);
  } catch (error) {
    if (!deps.verifyToken) {
      await (timer ? timer.time("auth_quota", () => enforceQuota(request, "auth")) : enforceQuota(request, "auth"));
    }
    if (error instanceof FirebaseAdminConfigError) {
      throw error;
    }
    throw new AuthError("Your session expired. Please sign in again.", 401);
  }

  const signInProvider = decoded.firebase?.sign_in_provider;
  if (signInProvider === "anonymous") {
    throw new AuthError("Sign in with Google or email to continue.", 401);
  }

  const email = typeof decoded.email === "string" ? decoded.email : null;
  const name = typeof decoded.name === "string" ? decoded.name : null;

  const runApiQuota = () => {
    if (deps.syncProfile) return Promise.resolve();
    const call = () => enforceQuota(request, "api", { uid: decoded.uid });
    return timer ? timer.time("api_quota", call) : call();
  };

  const runProfileSync = () =>
    syncProfile({
      uid: decoded.uid,
      email,
      fullName: name,
      includeProfile: deps.includeProfile,
    });

  const [, profile] = await Promise.all([
    runApiQuota(),
    timer ? timer.time("profile_lookup", runProfileSync) : runProfileSync(),
  ]);

  return {
    uid: decoded.uid,
    email,
    name,
    profile,
  };
}

export function apiErrorResponse(error: unknown, timer?: ServerTimer): NextResponse {
  const withTiming = (res: NextResponse) => {
    timer?.applyToHeaders(res.headers);
    return res;
  };

  if (error instanceof QuotaError) {
    return withTiming(NextResponse.json({ error: error.message }, {
      status: 429, headers: { "Retry-After": String(error.retryAfter) },
    }));
  }

  if (error instanceof AccountRetiredError) {
    return withTiming(NextResponse.json(
      { error: error.message },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    ));
  }

  if (error instanceof AuthError) {
    return withTiming(NextResponse.json({ error: error.message }, { status: error.status }));
  }

  if (error instanceof HttpError) {
    return withTiming(NextResponse.json({ error: error.message }, { status: error.status }));
  }

  if (error instanceof ZodError) {
    return withTiming(NextResponse.json(
      {
        error: "Validation failed.",
        details: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    ));
  }

  if (
    error instanceof FirebaseAdminConfigError ||
    error instanceof SupabaseConfigError
  ) {
    console.error("[API] Integration unavailable.");
    return withTiming(NextResponse.json(
      { error: "Server integration is not configured yet." },
      { status: 503 }
    ));
  }

  console.error("[API] Unexpected failure.");
  return withTiming(NextResponse.json(
    { error: "An unexpected server error occurred." },
    { status: 500 }
  ));
}

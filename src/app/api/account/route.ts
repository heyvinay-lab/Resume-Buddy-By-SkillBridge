import { NextResponse } from "next/server";
import { z } from "zod";
import { parseJsonBody } from "@/lib/api/helpers";
import { finishFirebaseDeletion } from "@/lib/auth/lifecycle";
import { apiErrorResponse, extractBearerToken, HttpError } from "@/lib/auth/verify";
import {
  FirebaseAdminConfigError,
  getFirebaseAdminAuth,
  verifyFirebaseIdToken,
} from "@/lib/firebase/admin";
import { enforceQuota } from "@/lib/security/quota";
import { ServerTimer } from "@/lib/perf/server-timing";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

async function verifyOptionalAccountToken(request: Request, timer?: ServerTimer) {
  const token = extractBearerToken(request);
  if (!token) return null;
  try {
    return await verifyFirebaseIdToken(token, { checkRevoked: true, timer });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigError) {
      throw error;
    }
    return null;
  }
}

export async function GET(request: Request) {
  const timer = new ServerTimer();
  try {
    await timer.time("auth_quota", () => enforceQuota(request, "auth"));
    const decoded = await verifyOptionalAccountToken(request, timer);
    if (!decoded) {
      throw new HttpError("Sign in to inspect your account.", 401);
    }

    if (decoded.firebase?.sign_in_provider === "anonymous") {
      throw new HttpError("Sign in with Google or email to inspect your account.", 401);
    }

    await timer.time("api_quota", () => enforceQuota(request, "api", { uid: decoded.uid }));

    const auth = await timer.time("fb_admin_init", () => getFirebaseAdminAuth());
    const [record, pubCountResult] = await Promise.all([
      timer.time("fb_get_user", () =>
        auth.getUser(decoded.uid).catch((err: unknown) => {
          const code =
            typeof err === "object" && err !== null && "code" in err ? err.code : undefined;
          if (code === "auth/user-not-found") {
            throw new HttpError("Sign in to inspect your account.", 401);
          }
          throw new Error("Could not load account status.");
        })
      ),
      timer.time("db_pub_count", () =>
        getSupabaseServerClient()
          .from("resume_publications")
          .select("resume_id, tailored_resumes!inner(user_id)", {
            count: "exact",
            head: true,
          })
          .eq("published", true)
          .eq("tailored_resumes.user_id", decoded.uid)
      ),
    ]);
    const { count, error: countError } = pubCountResult;

    const providerSet = new Set<string>();
    for (const provider of record.providerData ?? []) {
      if (provider?.providerId) {
        providerSet.add(provider.providerId);
      }
    }
    const providers = Array.from(providerSet);
    const hasPassword =
      providers.includes("password") ||
      (typeof record.passwordHash === "string" &&
        record.passwordHash.length > 0 &&
        record.passwordHash !== "REDACTED");

    const res = NextResponse.json(
      {
        status: "ok",
        isAnonymous: false,
        emailVerified: Boolean(record.emailVerified),
        providers,
        hasPassword,
        publishedLinksCount: countError ? null : (count ?? 0),
      },
      { status: 200, headers: { "Cache-Control": "private, no-store" } }
    );
    timer.applyToHeaders(res.headers);
    return res;
  } catch (error) {
    return apiErrorResponse(error, timer);
  }
}

export async function DELETE(request: Request) {
  try {
    await enforceQuota(request, "auth");
    const user = await verifyOptionalAccountToken(request);
    if (!user) throw new HttpError("Sign in to delete your account.", 401);
    if (user.firebase?.sign_in_provider === "anonymous") {
      throw new HttpError("Sign in with Google or email to manage your account.", 401);
    }
    await enforceQuota(request, "api", { uid: user.uid });
    if (Date.now() / 1000 - user.auth_time > 300) {
      throw new HttpError("For security, confirm your sign-in again before deleting your account.", 403);
    }
    z.object({ confirmation: z.literal("DELETE") }).strict().parse(await parseJsonBody(request, 1024));
    const { error } = await getSupabaseServerClient().rpc("erase_account_data", { p_uid: user.uid });
    if (error) throw new Error("Account deletion failed.");
    const finished = await finishFirebaseDeletion(user.uid);
    return NextResponse.json(
      { status: finished ? "deleted" : "cleanup_pending" },
      { status: finished ? 200 : 202, headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { parseJsonBody } from "@/lib/api/helpers";
import { finishFirebaseDeletion } from "@/lib/auth/lifecycle";
import { apiErrorResponse, extractBearerToken, HttpError } from "@/lib/auth/verify";
import { verifyFirebaseIdToken } from "@/lib/firebase/admin";
import { enforceQuota } from "@/lib/security/quota";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function DELETE(request: Request) {
  try {
    await enforceQuota(request, "auth");
    const token = extractBearerToken(request);
    const user = token ? await verifyFirebaseIdToken(token).catch(() => null) : null;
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
    return NextResponse.json({ status: finished ? "deleted" : "cleanup_pending" }, { status: finished ? 200 : 202 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

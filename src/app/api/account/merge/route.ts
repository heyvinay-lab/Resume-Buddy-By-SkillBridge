import { NextResponse } from "next/server";
import { z } from "zod";
import { parseJsonBody } from "@/lib/api/helpers";
import { finishFirebaseDeletion } from "@/lib/auth/lifecycle";
import { apiErrorResponse, HttpError, verifyAuthenticatedRequest } from "@/lib/auth/verify";
import { verifyFirebaseIdToken } from "@/lib/firebase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const MergeRequest = z.object({ guest_token: z.string().min(1).max(8192) }).strict();

export async function POST(request: Request) {
  try {
    const destination = await verifyAuthenticatedRequest(request);
    if (destination.isGuest) throw new HttpError("Sign in to the destination account first.", 403);
    const { guest_token } = MergeRequest.parse(await parseJsonBody(request, 10_240));
    const guest = await verifyFirebaseIdToken(guest_token).catch(() => null);
    if (!guest || guest.uid === destination.uid || guest.firebase.sign_in_provider !== "anonymous") {
      throw new HttpError("The guest session could not be verified.", 401);
    }
    const db = getSupabaseServerClient();
    const { error } = await db.rpc("merge_guest_data", { p_guest: guest.uid, p_destination: destination.uid });
    if (error) throw new HttpError("Guest data could not be transferred. Your guest work is still available. Try again.", 409);
    return NextResponse.json({ status: "merged" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

// Finalize only after the browser has adopted the destination session.
export async function DELETE(request: Request) {
  try {
    const destination = await verifyAuthenticatedRequest(request);
    if (destination.isGuest) throw new HttpError("Sign in to the destination account first.", 403);
    const { guest_token } = MergeRequest.parse(await parseJsonBody(request, 10_240));
    const guest = await verifyFirebaseIdToken(guest_token).catch(() => null);
    if (!guest || guest.firebase.sign_in_provider !== "anonymous") return NextResponse.json({ status: "ok" });
    const db = getSupabaseServerClient();
    const { createHash } = await import("node:crypto");
    const digest = createHash("sha256").update(destination.uid).digest("hex");
    const pending = await db.from("account_tombstones").select("firebase_pending_uid")
      .eq("reason", "merged").eq("firebase_pending_uid", guest.uid)
      .eq("destination_hash", `\\x${digest}`).maybeSingle();
    if (!pending.error && pending.data) await finishFirebaseDeletion(guest.uid);
    return NextResponse.json({ status: "ok" });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { finishFirebaseDeletion } from "@/lib/auth/lifecycle";
import { getSupabaseServerClientOrNull } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const provided = request.headers.get("x-health-secret");
  const expected = process.env.HEALTH_CHECK_SECRET?.trim();
  if (!provided) {
    const status = getSupabaseServerClientOrNull() ? "available" : "not_configured";
    return NextResponse.json({ status: "ok", ok: true, timestamp: new Date().toISOString(), supabase: status });
  }

  const hash = (value: string) => createHash("sha256").update(value).digest();
  if (!expected || !timingSafeEqual(hash(provided), hash(expected))) {
    return NextResponse.json({ error: "Invalid health check credentials." }, { status: 401 });
  }

  const supabase = getSupabaseServerClientOrNull();
  if (!supabase) return NextResponse.json({ status: "degraded" }, { status: 503 });
  const { error } = await supabase.rpc("record_health_ping");
  if (error) return NextResponse.json({ status: "degraded" }, { status: 503 });
  const pending = await supabase.from("account_tombstones").select("firebase_pending_uid")
    .not("firebase_pending_uid", "is", null).order("created_at").limit(15);
  if (!pending.error) {
    await Promise.allSettled((pending.data ?? []).map(({ firebase_pending_uid }) => finishFirebaseDeletion(firebase_pending_uid)));
  }
  return NextResponse.json({ status: "ok", ok: true, supabase: "connected" });
}

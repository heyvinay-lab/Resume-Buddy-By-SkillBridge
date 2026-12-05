import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getSupabaseServerClientOrNull } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

function extractHealthCredential(request: Request): string | null {
  const secretHeader = request.headers.get("x-health-secret")?.trim();
  if (secretHeader) return secretHeader;

  const authHeader = request.headers.get("authorization");
  if (!authHeader) return null;
  const [scheme, ...rest] = authHeader.trim().split(/\s+/);
  if (!scheme || scheme.toLowerCase() !== "bearer") return null;
  const token = rest.join(" ").trim();
  return token.length > 0 ? token : null;
}

function matchesSecret(provided: string, expected: string): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(provided), hash(expected));
}

export async function GET(request: Request) {
  const timestamp = new Date().toISOString();
  const expected = process.env.HEALTH_CHECK_SECRET?.trim() ?? "";
  const provided = extractHealthCredential(request);
  const secretConfigured = expected.length > 0;

  if (secretConfigured) {
    if (!provided || !matchesSecret(provided, expected)) {
      return NextResponse.json(
        { status: "unauthorized", ok: false, timestamp },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
  }

  const supabase = getSupabaseServerClientOrNull();
  if (!supabase) {
    return NextResponse.json(
      {
        status: "ok",
        ok: true,
        timestamp,
        supabase: "not_configured",
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  const rpcResult = await supabase.rpc("record_health_ping");
  if (rpcResult.error) {
    const existing = await supabase
      .from("health_checks")
      .select("ping_count")
      .eq("id", "keepalive")
      .maybeSingle<{ ping_count?: number }>();

    const nextCount = Number(existing.data?.ping_count ?? 0) + 1;
    const upsertResult = await supabase
      .from("health_checks")
      .upsert(
        {
          id: "keepalive",
          last_pinged_at: timestamp,
          ping_count: nextCount,
        },
        { onConflict: "id" }
      );

    if (upsertResult.error) {
      return NextResponse.json(
        {
          status: "degraded",
          ok: false,
          timestamp,
          supabase: "error",
        },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }
  }

  if (secretConfigured) {
    try {
      const pending = await supabase
        .from("account_tombstones")
        .select("firebase_pending_uid")
        .not("firebase_pending_uid", "is", null)
        .order("created_at")
        .limit(15);

      const uids = (pending.data ?? [])
        .map((row) => row.firebase_pending_uid)
        .filter((uid): uid is string => typeof uid === "string" && uid.length > 0);

      if (!pending.error && uids.length > 0) {
        const { finishFirebaseDeletion } = await import("@/lib/auth/lifecycle");
        await Promise.allSettled(uids.map((uid) => finishFirebaseDeletion(uid)));
      }
    } catch {
      // Never let optional cleanup block keep-alive success
    }
  }

  return NextResponse.json(
    {
      status: "ok",
      ok: true,
      timestamp,
      supabase: "connected",
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getIntegrationStatus } from "@/lib/config/env";
import { getSupabaseServerClientOrNull } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function hasValidHealthSecret(request: Request, expected: string): boolean {
  const provided =
    request.headers.get("x-health-secret") ||
    new URL(request.url).searchParams.get("secret") ||
    "";

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, providedBuf);
}

export async function GET(request: Request) {
  const timestamp = new Date().toISOString();
  const supabase = getSupabaseServerClientOrNull();

  if (!supabase) {
    return NextResponse.json({
      status: "ok",
      ok: true,
      app: "resume-buddy",
      timestamp,
      supabase: "not_configured",
      integrations: getIntegrationStatus(),
    });
  }

  const configuredSecret = process.env.HEALTH_CHECK_SECRET?.trim();
  const canWriteKeepalive =
    !configuredSecret || hasValidHealthSecret(request, configuredSecret);

  try {
    const { data: existing, error: readError } = await supabase
      .from("health_checks")
      .select("id, ping_count, last_pinged_at")
      .eq("id", "keepalive")
      .maybeSingle<{
        id: string;
        ping_count: number;
        last_pinged_at: string;
      }>();

    if (readError) {
      throw readError;
    }

    if (canWriteKeepalive) {
      const nextCount = (existing?.ping_count ?? 0) + 1;
      const { error: upsertError } = await supabase
        .from("health_checks")
        .upsert(
          {
            id: "keepalive",
            last_pinged_at: timestamp,
            ping_count: nextCount,
          },
          { onConflict: "id" }
        );

      if (upsertError) {
        throw upsertError;
      }

      return NextResponse.json({
        status: "ok",
        ok: true,
        app: "resume-buddy",
        timestamp,
        supabase: "connected",
        ping_count: nextCount,
      });
    }

    return NextResponse.json({
      status: "ok",
      ok: true,
      app: "resume-buddy",
      timestamp,
      supabase: "connected",
    });
  } catch (error) {
    console.error("[HealthCheckError]", error);
    return NextResponse.json(
      {
        status: "degraded",
        ok: false,
        app: "resume-buddy",
        timestamp,
        supabase: "error",
      },
      { status: 503 }
    );
  }
}

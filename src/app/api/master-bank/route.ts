import { NextResponse } from "next/server";
import {
  MasterBankPatchSchema,
  MasterBankPostSchema,
} from "@/lib/ai/schemas";
import { parseJsonBody, parseUuidParam } from "@/lib/api/helpers";
import {
  apiErrorResponse,
  HttpError,
  verifyAuthenticatedRequest,
} from "@/lib/auth/verify";
import { persistMasterBankEntries } from "@/lib/master-bank/persist";
import { runWithServerTimer, ServerTimer } from "@/lib/perf/server-timing";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { MasterBankItem, Profile } from "@/types/resume";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const timer = new ServerTimer();
  return runWithServerTimer(timer, async () => {
    try {
      const authUser = await verifyAuthenticatedRequest(request);
    const supabase = getSupabaseServerClient();

    const { data: items, error } = await timer.time("db_items", () =>
      supabase
        .from("master_bank_items")
        .select("*")
        .eq("user_id", authUser.uid)
        .order("item_type", { ascending: true })
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true })
        .returns<MasterBankItem[]>()
    );

    if (error) {
      throw new Error(`Failed to fetch Master Bank items: ${error.message}`);
    }

    const res = NextResponse.json(
      {
        status: "ok",
        profile: authUser.profile,
        items: items ?? [],
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
    timer.applyToHeaders(res.headers);
    return res;
    } catch (error) {
      return apiErrorResponse(error, timer);
    }
  });
}

export async function POST(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const rawBody = await parseJsonBody(request);
    const parsed = MasterBankPostSchema.parse(rawBody);
    const supabase = getSupabaseServerClient();

    const itemsToInsert = "items" in parsed ? parsed.items : [parsed];
    const profileUpdates = "items" in parsed ? parsed.profile : undefined;

    const saved = await persistMasterBankEntries({
      supabase,
      userId: authUser.uid,
      currentProfile: authUser.profile,
      profileUpdates,
      items: itemsToInsert,
    });

    return NextResponse.json(
      {
        status: "ok",
        profile: saved.profile,
        items: saved.items,
      },
      { status: 201, headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const rawBody = await parseJsonBody(request);
    const parsed = MasterBankPatchSchema.parse(rawBody);
    const supabase = getSupabaseServerClient();

    if (parsed.kind === "profile") {
      if (Object.keys(parsed.profile).length === 0) {
        return NextResponse.json(
          {
            status: "ok",
            profile: authUser.profile,
          },
          { headers: { "Cache-Control": "private, no-store" } }
        );
      }

      const runUpdate = (updates: typeof parsed.profile) =>
        supabase
          .from("profiles")
          .update(updates)
          .eq("id", authUser.uid)
          .select("*")
          .single<Profile>();

      let { data: profile, error } = await runUpdate(parsed.profile);
      if (
        error &&
        "social_links" in parsed.profile &&
        /social_links|schema cache|column/i.test(error.message ?? "")
      ) {
        const rest = { ...parsed.profile };
        delete rest.social_links;
        if (Object.keys(rest).length === 0) {
          return NextResponse.json(
            {
              status: "ok",
              profile: authUser.profile,
            },
            { headers: { "Cache-Control": "private, no-store" } }
          );
        }
        ({ data: profile, error } = await runUpdate(rest));
      }

      if (error || !profile) {
        throw new Error(
          `Failed to update profile: ${error?.message ?? "Unknown database error"}`
        );
      }

      return NextResponse.json(
        { status: "ok", profile },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    if (parsed.kind === "reorder") {
      const { data, error } = await supabase.rpc("reorder_career_entries", {
        p_uid: authUser.uid, p_items: parsed.items,
      });
      if (error?.code === "P0001") throw new HttpError("Career entries not found.", 404);
      if (error) throw new Error("Could not reorder career entries.");
      return NextResponse.json(
        { status: "ok", updated_count: data },
        { headers: { "Cache-Control": "private, no-store" } }
      );

    }

    if (Object.keys(parsed.updates).length === 0) {
      throw new HttpError("No update fields were provided.", 400);
    }

    const { data: item, error } = await supabase
      .from("master_bank_items")
      .update(parsed.updates)
      .eq("id", parsed.id)
      .eq("user_id", authUser.uid)
      .select("*")
      .maybeSingle<MasterBankItem>();

    if (error) {
      throw new Error(`Failed to update profile entry: ${error.message}`);
    }
    if (!item) {
      throw new HttpError("Profile entry not found.", 404);
    }

    return NextResponse.json(
      { status: "ok", item },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request, { includeProfile: false });
    const urlId = new URL(request.url).searchParams.get("id");
    let rawId = urlId;

    if (!rawId) {
      const body = await parseJsonBody(request, undefined, true);
      if (
        body &&
        typeof body === "object" &&
        "id" in body &&
        typeof body.id === "string"
      ) {
        rawId = body.id;
      }
    }

    if (!rawId) {
      throw new HttpError("Missing profile entry ID.", 400);
    }

    const itemId = parseUuidParam(rawId, "profile entry");
    const supabase = getSupabaseServerClient();

    const { data: deleted, error } = await supabase
      .from("master_bank_items")
      .delete()
      .eq("id", itemId)
      .eq("user_id", authUser.uid)
      .select("id")
      .maybeSingle<{ id: string }>();

    if (error) {
      throw new Error(`Failed to delete profile entry: ${error.message}`);
    }
    if (!deleted) {
      throw new HttpError("Profile entry not found.", 404);
    }

    return NextResponse.json(
      { status: "ok", deleted_id: deleted.id },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

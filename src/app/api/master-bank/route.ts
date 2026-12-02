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
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { MasterBankItem, Profile } from "@/types/resume";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const supabase = getSupabaseServerClient();

    const { data: items, error } = await supabase
      .from("master_bank_items")
      .select("*")
      .eq("user_id", authUser.uid)
      .order("item_type", { ascending: true })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .returns<MasterBankItem[]>();

    if (error) {
      throw new Error(`Failed to fetch Master Bank items: ${error.message}`);
    }

    return NextResponse.json({
      status: "ok",
      profile: authUser.profile,
      items: items ?? [],
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const rawBody = await parseJsonBody(request);
    const parsed = MasterBankPostSchema.parse(rawBody);
    const supabase = getSupabaseServerClient();

    const itemsToInsert = "items" in parsed ? parsed.items : [parsed];
    const profileUpdates = "items" in parsed ? parsed.profile : undefined;

    let latestProfile: Profile = authUser.profile;
    if (profileUpdates && Object.keys(profileUpdates).length > 0) {
      const { data: updatedProfile, error: profileError } = await supabase
        .from("profiles")
        .update(profileUpdates)
        .eq("id", authUser.uid)
        .select("*")
        .single<Profile>();

      if (profileError || !updatedProfile) {
        throw new Error(
          `Failed to update profile: ${profileError?.message ?? "Unknown DB error"}`
        );
      }
      latestProfile = updatedProfile;
    }

    const rows = itemsToInsert.map((item) => ({
      user_id: authUser.uid,
      item_type: item.item_type,
      title: item.title,
      subtitle: item.subtitle ?? null,
      location: item.location ?? null,
      start_date: item.start_date ?? null,
      end_date: item.end_date ?? null,
      is_current: item.is_current,
      bullets: item.bullets,
      tags: item.tags,
      metadata: item.metadata,
      sort_order: item.sort_order,
    }));

    const { data: inserted, error: insertError } = await supabase
      .from("master_bank_items")
      .insert(rows)
      .select("*")
      .returns<MasterBankItem[]>();

    if (insertError) {
      throw new Error(`Failed to insert Master Bank items: ${insertError.message}`);
    }

    return NextResponse.json(
      {
        status: "ok",
        profile: latestProfile,
        items: inserted ?? [],
      },
      { status: 201 }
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
        return NextResponse.json({
          status: "ok",
          profile: authUser.profile,
        });
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .update(parsed.profile)
        .eq("id", authUser.uid)
        .select("*")
        .single<Profile>();

      if (error || !profile) {
        throw new Error(
          `Failed to update profile: ${error?.message ?? "Unknown DB error"}`
        );
      }

      return NextResponse.json({ status: "ok", profile });
    }

    if (parsed.kind === "reorder") {
      await Promise.all(
        parsed.items.map(async ({ id, sort_order }) => {
          const { error } = await supabase
            .from("master_bank_items")
            .update({ sort_order })
            .eq("id", id)
            .eq("user_id", authUser.uid);

          if (error) {
            throw new Error(`Failed to reorder Master Bank item: ${error.message}`);
          }
        })
      );

      return NextResponse.json({
        status: "ok",
        updated_count: parsed.items.length,
      });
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
      throw new Error(`Failed to update Master Bank item: ${error.message}`);
    }
    if (!item) {
      throw new HttpError("Master Bank item not found.", 404);
    }

    return NextResponse.json({ status: "ok", item });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const urlId = new URL(request.url).searchParams.get("id");
    let rawId = urlId;

    if (!rawId) {
      const body = await request.json().catch(() => null);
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
      throw new HttpError("Missing Master Bank item ID.", 400);
    }

    const itemId = parseUuidParam(rawId, "Master Bank item");
    const supabase = getSupabaseServerClient();

    const { data: deleted, error } = await supabase
      .from("master_bank_items")
      .delete()
      .eq("id", itemId)
      .eq("user_id", authUser.uid)
      .select("id")
      .maybeSingle<{ id: string }>();

    if (error) {
      throw new Error(`Failed to delete Master Bank item: ${error.message}`);
    }
    if (!deleted) {
      throw new HttpError("Master Bank item not found.", 404);
    }

    return NextResponse.json({ status: "ok", deleted_id: deleted.id });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { parseJsonBody, parseUuidParam } from "@/lib/api/helpers";
import { apiErrorResponse, HttpError, verifyAuthenticatedRequest } from "@/lib/auth/verify";
import { DEFAULT_PUBLICATION, PublicationCommandSchema, projectPublication, type PublicationRow } from "@/lib/resume/publication";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { TailoredResume } from "@/types/resume";

interface Context { params: Promise<{ id: string }> }

async function ownerContext(request: Request, context: Context) {
  const user = await verifyAuthenticatedRequest(request);
  const id = parseUuidParam((await context.params).id, "resume");
  const db = getSupabaseServerClient();
  const owned = await db.from("tailored_resumes").select("id, template_id, spacing_mode, tailored_content")
    .eq("user_id", user.uid).eq("id", id).maybeSingle<TailoredResume>();
  if (owned.error) throw new Error("Publication owner lookup failed.");
  if (!owned.data) throw new HttpError("Resume not found.", 404);
  const result = await db.from("resume_publications").select("*").eq("resume_id", id).maybeSingle<PublicationRow>();
  if (result.error) throw new Error("Publication lookup failed.");
  return { user, id, db, resume: owned.data, row: result.data };
}

function response(row: PublicationRow | null) {
  return NextResponse.json({
    publication: row ? { published: row.published, slug: row.slug, settings: row.settings } : null,
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request, context: Context) {
  try {
    return response((await ownerContext(request, context)).row);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PUT(request: Request, context: Context) {
  try {
    const { user, id, db, resume, row } = await ownerContext(request, context);
    if (user.isGuest) throw new HttpError("Link Google or email before publishing a resume.", 403);
    const { action, settings } = PublicationCommandSchema.parse(await parseJsonBody(request, 4096));
    if (action === "revoke") {
      if (row) {
        const result = await db.from("resume_publications").delete().eq("resume_id", id).eq("updated_at", row.updated_at).select("resume_id");
        if (result.error) throw new Error("Publication revoke failed.");
        if (!result.data?.length) throw new HttpError("Sharing settings changed. Reopen the sharing panel.", 409);
      }
      return response(null);
    }
    if (!row && action !== "publish") throw new HttpError("Publish this resume first.", 409);

    const current = row?.settings ?? DEFAULT_PUBLICATION;
    const next = action === "publish" || action === "settings" ? settings ?? current : current;
    if (action === "settings" && next.mode !== current.mode) {
      throw new HttpError("Publish the current version to change sharing mode.", 400);
    }

    const values = {
      slug: !row || action === "rotate" ? randomBytes(24).toString("base64url") : row.slug,
      published: action === "publish" || (action !== "unpublish" && Boolean(row?.published)),
      settings: next,
      snapshot: next.mode === "live" ? null
        : action === "publish" ? projectPublication(resume, next)
        : row?.snapshot ? projectPublication(row.snapshot, next) : null,
    };

    const result = row
      ? await db.from("resume_publications").update(values)
        .eq("resume_id", id).eq("updated_at", row.updated_at).select("*").maybeSingle<PublicationRow>()
      : await db.from("resume_publications").insert({ resume_id: id, ...values }).select("*").maybeSingle<PublicationRow>();
    if (result.error?.code === "23505" || (!result.error && !result.data)) {
      throw new HttpError("Sharing settings changed. Reopen the sharing panel.", 409);
    }
    if (result.error) throw new Error("Publication change failed.");
    return response(result.data);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

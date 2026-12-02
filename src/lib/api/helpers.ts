import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { UuidSchema } from "@/lib/ai/schemas";
import { HttpError } from "@/lib/auth/verify";

export const APPLICATION_WITH_RESUME_SELECT =
  "*, tailored_resume:tailored_resumes(*)";

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new HttpError("Invalid JSON request body.", 400);
  }
}

export function parseUuidParam(rawId: string, label = "resource"): string {
  const parsed = UuidSchema.safeParse(rawId);
  if (!parsed.success) {
    throw new HttpError(`Invalid ${label} ID. Expected UUID.`, 400);
  }
  return parsed.data;
}

export async function verifyOwnedTailoredResume(
  supabase: SupabaseClient,
  userId: string,
  resumeId: string
): Promise<void> {
  const { data, error } = await supabase
    .from("tailored_resumes")
    .select("id")
    .eq("id", resumeId)
    .eq("user_id", userId)
    .maybeSingle<{ id: string }>();

  if (error) {
    throw new Error(`Failed to verify tailored resume ownership: ${error.message}`);
  }
  if (!data) {
    throw new HttpError(
      "Referenced tailored resume was not found for this user.",
      404
    );
  }
}

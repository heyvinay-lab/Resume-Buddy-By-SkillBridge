import "server-only";

import { UuidSchema } from "@/lib/ai/schemas";
import { HttpError } from "@/lib/auth/verify";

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

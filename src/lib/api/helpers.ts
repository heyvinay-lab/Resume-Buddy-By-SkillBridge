import "server-only";

import { UuidSchema } from "@/lib/ai/schemas";
import { HttpError } from "@/lib/auth/verify";
import { JSON_BODY_LIMIT, readBoundedBody } from "@/lib/api/body";

export async function parseJsonBody(request: Request, limit = JSON_BODY_LIMIT, allowEmpty = false): Promise<unknown> {
  const body = await readBoundedBody(request, limit);
  if (!body.length && allowEmpty) return {};
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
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

import "server-only";

import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export class QuotaError extends Error {
  constructor(readonly retryAfter: number) {
    super("Too many requests. Try again later.");
  }
}

function trustedIp(request: Request): string | null {
  if (process.env.VERCEL !== "1") return null;
  const address = request.headers.get("x-vercel-forwarded-for")?.trim();
  return address && isIP(address) ? address : null;
}

export async function enforceQuota(
  request: Request,
  scope: "api" | "ai" | "public" | "auth",
  user?: { uid: string; isGuest: boolean },
) {
  const ip = trustedIp(request);
  if (!ip && !user) return;

  const secret = process.env.RATE_LIMIT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Rate limit key is missing.");

  const keys: string[] = [];
  const limits: number[] = [];
  const add = (kind: string, identity: string, limit: number) => {
    keys.push(createHmac("sha256", secret).update(`quota:${scope}:${kind}:${identity}`).digest("hex"));
    limits.push(limit);
  };

  if (ip) add("ip", ip, scope === "ai" ? 60 : scope === "api" ? 600 : 120);
  if (user) add("uid", user.uid, scope === "ai" ? (user.isGuest ? 5 : 20) : 180);

  const { data, error } = await getSupabaseServerClient().rpc("take_request_quota", {
    p_keys: keys,
    p_limits: limits,
    p_seconds: scope === "ai" ? 86400 : 60,
  });
  if (error || typeof data !== "number") throw new Error("Rate limiter unavailable.");
  if (data > 0) throw new QuotaError(data);
}

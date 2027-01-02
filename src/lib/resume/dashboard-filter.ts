export type DashboardFilter = "all" | "base" | "tailored" | "published";
export type DashboardSort = "updated" | "created" | "ats" | "title";

/** Parses and validates the `/dashboard?filter=...` query value, defaulting to `"all"`. */
export function parseDashboardFilter(raw: unknown): DashboardFilter {
  if (typeof raw !== "string") return "all";
  const normalized = raw.trim().toLowerCase();
  if (normalized === "base" || normalized === "tailored" || normalized === "published") {
    return normalized;
  }
  return "all";
}

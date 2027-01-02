import { describe, expect, it, vi } from "vitest";

interface FakeRow {
  slug: string;
  published: boolean;
  updated_at: string;
  settings: { index?: boolean };
}

let mockRows: FakeRow[] = [];

vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServerClientOrNull: () => ({
    from: () => {
      const filters: Array<(row: FakeRow) => boolean> = [];
      let orderDesc = false;
      let maxRows = Infinity;
      const builder = {
        select: () => builder,
        eq: (col: keyof FakeRow, val: unknown) => {
          filters.push((r) => r[col] === val);
          return builder;
        },
        contains: (col: string, val: { index?: boolean }) => {
          if (col === "settings" && typeof val.index === "boolean") {
            filters.push((r) => r.settings?.index === val.index);
          }
          return builder;
        },
        order: (_col: string, opts?: { ascending?: boolean }) => {
          orderDesc = opts?.ascending === false;
          return builder;
        },
        limit: async (n: number) => {
          maxRows = n;
          let out = mockRows.filter((r) => filters.every((f) => f(r)));
          if (orderDesc) {
            out = [...out].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
          }
          return { data: out.slice(0, maxRows), error: null };
        },
      };
      return builder;
    },
  }),
}));

import sitemap from "@/app/sitemap";

function buildRows(eligibleCount: number): FakeRow[] {
  const rows: FakeRow[] = [
    // Private / revoked / index-disabled noise rows that must NEVER appear
    { slug: "private-unpublished-row", published: false, updated_at: "2026-12-28T12:00:00Z", settings: { index: true } },
    { slug: "published-noindex-row", published: true, updated_at: "2026-12-28T11:00:00Z", settings: { index: false } },
  ];
  for (let i = 0; i < 600; i += 1) {
    rows.push({
      slug: `noise-noindex-${i}`,
      published: true,
      updated_at: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(),
      settings: { index: false },
    });
  }
  for (let i = 0; i < eligibleCount; i += 1) {
    rows.push({
      slug: `eligible-slug-${String(i).padStart(4, "0")}`,
      published: true,
      updated_at: new Date(Date.UTC(2026, 11, 20, 0, i)).toISOString(),
      settings: { index: true },
    });
  }
  return rows;
}

describe("Sitemap Opt-In Publication Cap & Privacy (0 / 1 / 499 / 500 / 501 / 1000)", () => {
  for (const count of [0, 1, 499, 500, 501, 1000]) {
    it(`handles ${count} eligible opt-in rows behind 602 private/noindex rows cleanly`, async () => {
      mockRows = buildRows(count);
      const entries = await sitemap();
      const dynamicEntries = entries.filter((e) => new URL(e.url).pathname.startsWith("/r/"));
      expect(dynamicEntries.length).toBe(Math.min(count, 500));
      expect(dynamicEntries.some((e) => e.url.includes("private-unpublished-row"))).toBe(false);
      expect(dynamicEntries.some((e) => e.url.includes("published-noindex-row"))).toBe(false);
      expect(dynamicEntries.some((e) => e.url.includes("noise-noindex-"))).toBe(false);
      if (count > 500) {
        // Newest 500 kept deterministically via updated_at DESC ordering
        const newestSlug = `eligible-slug-${String(count - 1).padStart(4, "0")}`;
        expect(dynamicEntries.some((e) => e.url.endsWith(`/r/${newestSlug}`))).toBe(true);
      }
    });
  }
});

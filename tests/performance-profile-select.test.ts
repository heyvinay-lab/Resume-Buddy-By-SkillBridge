import { afterEach, describe, expect, it, vi } from "vitest";

const selectedColumns = vi.hoisted(() => [] as string[]);
const maybeSingleMock = vi.hoisted(() => vi.fn());

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    from: () => ({
      select: (cols: string) => {
        selectedColumns.push(cols);
        return {
          eq: () => ({
            maybeSingle: maybeSingleMock,
          }),
        };
      },
    }),
  })),
}));

import { ensureUserProfile } from "@/lib/supabase/server";

describe("Supabase Server Lightweight Profile Select", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    selectedColumns.length = 0;
    maybeSingleMock.mockReset();
  });

  it("selects only id and is_guest when includeProfile is false", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key");

    maybeSingleMock.mockResolvedValue({
      data: { id: "uid-slim", is_guest: false },
      error: null,
    });

    const slimProfile = await ensureUserProfile({
      uid: "uid-slim",
      email: null,
      fullName: null,
      includeProfile: false,
    });

    expect(selectedColumns).toEqual(["id, is_guest"]);
    expect(slimProfile.id).toBe("uid-slim");
    expect(slimProfile.is_guest).toBe(false);
  });

  it("selects full profile columns when includeProfile is true or omitted", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key");

    maybeSingleMock.mockResolvedValue({
      data: { id: "uid-full", email: "full@example.test", is_guest: false },
      error: null,
    });

    const fullProfile = await ensureUserProfile({
      uid: "uid-full",
      email: "full@example.test",
      fullName: "Full User",
    });

    expect(selectedColumns).toEqual(["*"]);
    expect(fullProfile.email).toBe("full@example.test");
  });
});

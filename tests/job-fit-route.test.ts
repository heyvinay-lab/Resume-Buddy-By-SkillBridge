import { it, expect, vi } from "vitest";
import { POST } from "@/app/api/tailor/route";

const mocks = vi.hoisted(() => ({
  verify: vi.fn(async () => ({ uid: "owner", profile: {} })),
  quota: vi.fn(), generate: vi.fn(), from: vi.fn(),
}));
vi.mock("@/lib/auth/verify", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/auth/verify")>(), verifyAuthenticatedRequest: mocks.verify,
}));
vi.mock("@/lib/security/quota", () => ({ enforceQuota: mocks.quota }));
vi.mock("@/lib/supabase/server", () => ({ getSupabaseServerClient: () => ({ from: mocks.from }) }));
vi.mock("@/lib/ai/provider", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/ai/provider")>(), generateStructuredJson: mocks.generate,
}));

it("reads the owned resume, charges AI quota and reviews only visible content without inserting a draft", async () => {
  const original = {
    summary: "Private bio", layout: { hidden_sections: ["summary", "experience"] },
    experience: [{ title: "Private company" }],
    projects: [{ title: "API", item_type: "project", bullets: ["Built REST APIs"], tags: [], metadata: {} }],
    skills: [{ title: "Private skill", metadata: { visible: false } }],
  };
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    maybeSingle: async () => ({ data: { tailored_content: original } }),
  };
  mocks.from.mockReturnValue(query);
  mocks.generate.mockResolvedValue({data:{ checks:[{
    requirement: "REST APIs", priority: "required", match: "strong", evidenceId: 0,
    reason: "Built APIs", action: "Explain endpoint design", topic: "",
  }]}});
  const res = await POST(new Request("https://example.org/api/tailor?mode=fit", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source_resume_id: "7074f599-1501-4843-8fa7-9693b092e4b0",
      job_description: "Build REST APIs and maintain reliable backend services." }),
  }));
  expect(res.status).toBe(200);
  expect((await res.json()).score).toBe(100);
  expect(query.eq).toHaveBeenCalledWith("user_id", "owner");
  expect(mocks.quota).toHaveBeenCalledOnce();
  expect(mocks.generate.mock.calls[0][0].userPrompt).not.toContain("Private");
  expect(mocks.from).toHaveBeenCalledOnce();
  expect(res.headers.get("cache-control")).toContain("no-store");
});

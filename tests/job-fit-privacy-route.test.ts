import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/tailor/route";

const mocks = vi.hoisted(() => ({
  verify: vi.fn(async () => ({
    uid: "owner-pii",
    profile: {
      full_name: "Meera Rao",
      email: "meera.rao@example.test",
      phone: "+91 91234 56789",
      location: "Pune, India",
      linkedin_url: "https://linkedin.com/in/meera-rao-demo",
      github_url: "https://github.com/meera-rao-demo",
      portfolio_url: "https://meerarao.dev",
      social_links: [{ id: "s1", label: "Site", url: "https://writing.meerarao.io" }],
    },
  })),
  quota: vi.fn(),
  generate: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/lib/auth/verify", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/verify")>()),
  verifyAuthenticatedRequest: mocks.verify,
}));
vi.mock("@/lib/security/quota", () => ({ enforceQuota: mocks.quota }));
vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServerClient: () => ({ from: mocks.from }),
}));
vi.mock("@/lib/ai/provider", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/provider")>()),
  generateStructuredJson: mocks.generate,
}));

it("redacts candidate contact details, names, locations and custom social links before calling AI in mode=fit", async () => {
  const original = {
    contact: {
      full_name: "Meera Rao",
      email: "meera.rao@example.test",
      phone: "+91 91234 56789",
      location: "Pune, India",
      social_links: [{ id: "s2", label: "Demo", url: "https://resume-only.example.org/me" }],
    },
    summary:
      "Meera Rao in Pune, India. Email meera.rao@example.test or visit https://resume-only.example.org/me.",
    layout: { hidden_sections: ["achievements"] },
    projects: [
      {
        title: "Orders API",
        item_type: "project",
        bullets: ["Built REST APIs for https://writing.meerarao.io"],
        tags: ["TypeScript"],
        metadata: {},
      },
    ],
    achievements: [{ title: "Hidden Award", item_type: "achievement", bullets: [], tags: [], metadata: {} }],
  };

  mocks.from.mockReturnValue({
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: async () => ({ data: { id: "r1", revision: 2, tailored_content: original } }),
  });
  mocks.generate.mockResolvedValue({
    data: {
      checks: [
        {
          requirement: "REST APIs",
          priority: "required",
          match: "strong",
          evidenceId: 0,
          reason: "Orders API demonstrates REST endpoint work.",
          action: "Mention latency metrics if measured.",
          topic: "",
        },
      ],
    },
  });

  const res = await POST(
    new Request("https://example.org/api/tailor?mode=fit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source_resume_id: "7074f599-1501-4843-8fa7-9693b092e4b0",
        job_description: "Hiring backend engineer in Bengaluru, India. Required: REST APIs and PostgreSQL.",
      }),
    })
  );

  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body.score).toBe(100);
  const sentPrompt = mocks.generate.mock.calls[0][0].userPrompt as string;
  expect(sentPrompt).not.toContain("Meera Rao");
  expect(sentPrompt).not.toContain("meera.rao@example.test");
  expect(sentPrompt).not.toContain("91234");
  expect(sentPrompt).not.toContain("Pune");
  expect(sentPrompt).not.toContain("writing.meerarao.io");
  expect(sentPrompt).not.toContain("resume-only.example.org");
  expect(sentPrompt).not.toContain("Hidden Award");
  expect(sentPrompt).toContain("Bengaluru, India");
  expect(res.headers.get("cache-control")).toContain("no-store");
});

import { describe, expect, it } from "vitest";
import { readBoundedBody } from "@/lib/api/body";
import { supportedWording } from "@/lib/ai/grounding";
import { resolveSignInReturn } from "@/lib/auth/return-path";
import { analyzeResume } from "@/lib/resume/analysis";
import { DEFAULT_RESUME_LAYOUT, emptyResume, newResumeEntry } from "@/lib/resume/document";
import { safeResumeUrl } from "@/lib/resume/links";
import { DEFAULT_PUBLICATION, projectPublication } from "@/lib/resume/publication";

describe("Production validation and data boundaries", () => {
  it("bounds streamed request bodies without relying on Content-Length", async () => {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(6));
        controller.enqueue(new Uint8Array(6));
        controller.close();
      },
    });
    const request = new Request("http://localhost", {
      method: "POST", body: stream, duplex: "half",
    } as RequestInit);
    await expect(readBoundedBody(request, 10)).rejects.toMatchObject({ status: 413 });
    await expect(readBoundedBody(new Request("http://localhost", { method: "POST", body: "ok" }), 2)).resolves.toEqual(new Uint8Array([111, 107]));
  });

  it("validates sign-in returns and contact links", () => {
    expect(resolveSignInReturn("/create?mode=import")).toBe("/create?mode=import");
    expect(resolveSignInReturn("//example.com")).toBe("/dashboard");
    expect(safeResumeUrl("file:///resume.pdf")).toBeUndefined();
    expect(safeResumeUrl("https://example.test/work")).toBe("https://example.test/work");
  });

  it("accepts supported wording and rejects introduced facts or changed meaning", () => {
    expect(supportedWording("Utilized SQL for reports", "Used SQL for reports.")).toBe(true);
    expect(
      supportedWording(
        "Utilized TypeScript and Vitest to build API regression test suites covering 42 endpoints.",
        "Built TypeScript and Vitest API regression test suites covering 42 endpoints."
      )
    ).toBe(true);
    expect(
      supportedWording(
        "Responsible for designing responsive dashboards and testing navigation with support teams.",
        "Designed responsive dashboards and tested navigation with support teams."
      )
    ).toBe(true);
    expect(
      supportedWording(
        "Built checkout validation components and reduced latency by 28% using React memoization.",
        "Reduced checkout latency by 28% with React memoization and validation components."
      )
    ).toBe(true);
    // Reject hallucinated skills, inflated metrics, role exaggeration, and polarity flips
    expect(supportedWording("Assisted with a migration", "Led a migration")).toBe(false);
    expect(supportedWording("Improved throughput by 12%", "Improved throughput by 21%")).toBe(false);
    expect(supportedWording("Did not deploy to production", "Did deploy to production")).toBe(false);
    expect(
      supportedWording(
        "Built checkout validation components and reduced latency by 28% using React memoization.",
        "Implemented Next.js checkout optimizations reducing latency by 30% with PostgreSQL."
      )
    ).toBe(false);
  });

  it("computes comparable estimates and permits a lower score after changing visible content", () => {
    const content = emptyResume("Alex Example");
    content.summary = "Developed Java services and SQL tests.";
    const job = "Maintain Java services and SQL integration tests. Review reliability risks.";
    const before = analyzeResume(content, "classic-ats", job);
    const after = analyzeResume({ ...content, summary: "Implemented JavaScript libraries." }, "classic-ats", job);
    expect(before.matched).toContain("java");
    expect(after.matched).not.toContain("java");
    expect(after.score).toBeLessThan(before.score);
    expect(analyzeResume(content, "classic-ats").hasJob).toBe(false);
  });

  it("projects only enabled contact fields and visible resume content", () => {
    const content = emptyResume("Alex Example");
    content.contact.email = "private@example.test";
    content.contact.portfolio_url = "https://example.test/private";
    content.qr_target_url = "https://example.test/private-qr";
    content.layout = { ...DEFAULT_RESUME_LAYOUT, hidden_sections: ["summary"] };
    content.summary = "Hidden text.";
    content.experience = [{ ...newResumeEntry("private-uid", "experience", "Public title", 0),
      metadata: { credential_id: "private-credential", internal: "private-metadata" } }];
    const result = projectPublication({ template_id: "portfolio-v1", spacing_mode: "auto", tailored_content: content }, DEFAULT_PUBLICATION);
    expect(result.tailored_content.contact.full_name).toBe("Alex Example");
    expect(result.tailored_content.contact.email).toBeNull();
    expect(result.tailored_content.qr_target_url).toBeNull();
    expect(result.tailored_content.summary).toBe("");
    expect(JSON.stringify(result)).not.toContain("private");
    expect(result.tailored_content.experience[0].title).toBe("Public title");
  });
});

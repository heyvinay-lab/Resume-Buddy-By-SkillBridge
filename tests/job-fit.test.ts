import { expect, it } from "vitest";
import { buildFit, fitInput, fitSchema } from "@/lib/ai/job-fit";

const job = "Required: REST APIs, Python. Preferred: deploying models with Docker.";
const item = { title: "Orders", subtitle: null, item_type: "project" as const, metadata: {},
  bullets: ["Built Java REST APIs", "Packaged the API with Docker"], tags: [] };
const input = fitInput(job, "", [item, { ...item, title: "Secret", metadata: { visible: false } }]);
const rest = { requirement: "REST APIs", priority: "required", match: "strong", evidenceId: 0,
  reason: "Implemented REST endpoints", action: "Show what the API returned", topic: "" };
const checks = [rest,
  { ...rest, requirement: "Python", match: "unproven", evidenceId: -1, topic: "Python" },
  { ...rest, requirement: "deploying models with Docker", priority: "preferred", match: "transferable", evidenceId: 1, topic: "Docker" }];
const review = (rows: unknown[]) => buildFit(job, input.evidence, fitSchema.parse({ checks: rows }));

it("separates project evidence, adjacent experience and missing skills", () => {
  const fit = review(checks);
  expect(fit.score).toBe(50);
  expect(fit.checks[0].proof).toMatchObject({ title: "Orders", text: item.bullets[0] });
  expect(fit.checks[1].proof).toBeNull();
  expect(fit.checks[1].course?.url).toBe("https://docs.python.org/3/tutorial/");
  expect(fit.checks[2].proof?.text).toBe(item.bullets[1]);
  expect(input.userPrompt).not.toContain("Secret");
});
it("excludes invented criteria, repeated criteria and invalid evidence indexes", () => {
  expect(review([rest, rest, { ...rest, requirement: "Java" }, { ...rest, requirement: "Python", evidenceId: 999 }]).omitted).toBe(3);
  expect(review([]).score).toBeNull();
  expect(review([{...rest, evidenceId:-1}]).score).toBeNull();
});
it("does not accept model-supplied resource URLs or surface proof for unproven skills", () => {
  const fit = review([{ ...rest, match: "unproven", topic: "https://example.org" }]);
  expect(fit.score).toBe(0);
  expect(fit.checks[0]).toMatchObject({ proof:null, topic:"", course:null });
});

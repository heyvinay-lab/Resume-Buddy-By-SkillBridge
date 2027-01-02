import { it, expect } from "vitest";
import { existsSync, writeFileSync } from "node:fs";
import cases from "../phase2/scenarios.json";
import {
  analyzeTailoringOpportunity,
  runTailoringGeneration,
} from "@/features/tailoring/services/tailoringEngine";
import type { MasterBankItem, Profile } from "@/types/resume";

function input(c: (typeof cases)[number]) {
  const ts = "2026-01-01T00:00:00Z";
  const profile: Profile = {
    id: c.id,
    email: null,
    phone: null,
    location: null,
    portfolio_url: null,
    linkedin_url: null,
    github_url: null,
    full_name: c.name,
    summary: c.original,
    is_guest: false,
    languages: [],
    created_at: ts,
    updated_at: ts,
  };
  const project: MasterBankItem = {
    id: "00000000-0000-4000-8000-" + c.id.slice(1).padStart(12, "0"),
    user_id: c.id,
    item_type: "project",
    title: "Independent project",
    bullets: [c.supported[1]],
    subtitle: null,
    location: null,
    start_date: null,
    end_date: null,
    is_current: false,
    tags: [],
    metadata: {},
    sort_order: 0,
    created_at: ts,
    updated_at: ts,
  };
  return {
    profile,
    careerProfileItems: c.group === "incomplete" ? [] : [project],
    roleTitle: c.role,
    jobDescription: c.description,
    useAi: false,
  };
}
it("validates scenario inventory and scores deterministic triage separately", async () => {
  expect(new Set(cases.map((x) => x.description)).size).toBe(50);
  const rows = [];
  for (const c of cases) {
    const o = await analyzeTailoringOpportunity(input(c));
    rows.push({
      id: c.id,
      expected: c.strategy,
      actual: o.strategy,
      group: c.group,
      contradictions: o.jobAnalysis.contradictions,
      questions: o.followUpQuestions,
      requirements: o.evidenceMatches.map((x) => [x.requirement, x.status]),
    });
  }
  writeFileSync("qa/phase2/triage.json", JSON.stringify(rows, null, 2));
});
it.runIf(process.env.RB_PILOT === "confirmed-free-five")(
  "opt-in real generation",
  async () => {
    const file = "qa/phase2/pilot.json";
    if (existsSync(file))
      throw Error("Existing ledger. No additional calls authorized.");
    const ledger: { requests: Record<string, unknown>[]; cases: unknown[] } = {
      requests: [],
      cases: [],
    };
    const save = () => writeFileSync(file, JSON.stringify(ledger, null, 2));
    writeFileSync(file, JSON.stringify(ledger), { flag: "wx" });
    const net = globalThis.fetch;
    let stop = false,
      id = "";
    globalThis.fetch = async (url, init) => {
      const target = new URL(url instanceof Request ? url.url : String(url));
      const gem = target.hostname === "generativelanguage.googleapis.com";
      if (
        stop ||
        ledger.requests.length >= 5 ||
        target.protocol !== "https:" ||
        (!gem && target.hostname !== "api.groq.com")
      )
        throw Error("Network budget closed");
      const entry: Record<string, unknown> = {
        id,
        provider: gem ? "gemini" : "groq",
        model: gem
          ? target.pathname.split("/").at(-1)?.split(":")[0]
          : process.env.GROQ_MODEL || "openai/gpt-oss-120b",
      };
      ledger.requests.push(entry);
      save();
      const started = Date.now();
      try {
        const r = await net(url, { ...init, redirect: "error" });
        entry.http = r.status;
        if ([402, 403, 429].includes(r.status)) stop = true;
        if (r.ok) {
          const body = await r.clone().json();
          entry.inputTokens =
            body.usageMetadata?.promptTokenCount ?? body.usage?.prompt_tokens;
          entry.outputTokens =
            body.usageMetadata?.candidatesTokenCount ??
            body.usage?.completion_tokens;
          entry.rawProposal =
            body.candidates?.[0]?.content?.parts
              ?.filter((p: { thought?: boolean }) => !p.thought)
              .map((p: { text: string }) => p.text)
              .join("") ?? body.choices?.[0]?.message?.content;
        }
        return r;
      } finally {
        entry.ms = Date.now() - started;
        save();
      }
    };
    try {
      for (const n of [1, 11, 21, 36, 46]) {
        if (stop || ledger.requests.length >= 5) break;
        const c = cases[n - 1];
        id = c.id;
        const started = Date.now();
        try {
          const result = await runTailoringGeneration(input(c));
          ledger.cases.push({
            id,
            ms: Date.now() - started,
            provider: result.providerUsed,
            model: result.modelUsed,
            bundle: result.bundle,
          });
        } catch {
          ledger.cases.push({
            id,
            ms: Date.now() - started,
            status: "no validated final bundle",
          });
        }
        save();
        if (!ledger.requests.length) throw Error("Transport accounting failed");
      }
    } finally {
      globalThis.fetch = net;
    }
    expect(ledger.requests.length).toBeLessThanOrEqual(5);
  },
  180000,
);
import { TailorAIResponseSchema } from "@/lib/ai/schemas";
import { enforceGroundedTailoring } from "@/lib/ai/verify-tailoring";
import { readFileSync } from "node:fs";
it("checks unseen matching controls independently of original score bands", async () => {
  const controls = [
    ["Rust", "Rust", "direct"],
    ["FastAPI", "FastAPI", "direct"],
    ["Django", "Django", "direct"],
    ["Vue", "Angular", "transferable"],
    ["Looker", "Tableau", "transferable"],
    ["Knitting", "ICU nursing license", "mismatch"],
    ["Bookbinding", "Voice BPO", "mismatch"],
    ["Illustration", "Freight dispatch", "mismatch"],
  ];
  const rows = [];
  for (const [fact, need, expected] of controls) {
    const c = {
      ...cases[0],
      name: "Control " + fact,
      role: need + " specialist",
      original: "Completed an independent project using " + fact + ".",
      supported: [
        "Control " + fact,
        "Used " + fact + " for an independent project.",
      ],
      description:
        need + " specialist\nMandatory: proficiency with " + need + ".",
    };
    const o = await analyzeTailoringOpportunity(input(c));
    rows.push({
      fact,
      need,
      expected,
      actual: o.strategy,
      requirements: o.evidenceMatches.map((x) => x.status),
    });
  }
  writeFileSync("qa/phase2/holdout.json", JSON.stringify(rows, null, 2));
  expect(rows).toHaveLength(8);
});
it.runIf(existsSync("qa/phase2/pilot.json"))(
  "revalidates recorded raw outputs offline",
  async () => {
    const ledger = JSON.parse(readFileSync("qa/phase2/pilot.json", "utf8"));
    const rows = [];
    for (const r of ledger.requests) {
      if (!r.rawProposal) continue;
      const args = input(cases.find((c) => c.id === r.id)!);
      const o = await analyzeTailoringOpportunity(args);
      const data = TailorAIResponseSchema.parse(JSON.parse(r.rawProposal));
      const result = enforceGroundedTailoring(
        data,
        args.profile,
        args.careerProfileItems,
        "auto",
        { autoApplyProposals: true, evidencePool: o.evidencePool },
      );
      rows.push({
        id: r.id,
        provider: r.provider,
        rejected: result.rejected_claims,
        summary: result.tailored_content.summary,
        bullets: result.tailored_content.projects.flatMap((x) => x.bullets),
      });
    }
    writeFileSync("qa/phase2/replay.json", JSON.stringify(rows, null, 2));
    expect(rows).toHaveLength(3);
  },
);

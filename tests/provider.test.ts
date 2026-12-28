import { Type } from "@google/genai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { formatGeminiSchemaOutline, generateStructuredJson, parseJsonWithZod } from "@/lib/ai/provider";
import { tailorResponseGeminiSchema } from "@/lib/ai/gemini-schemas";

const gemini = vi.hoisted(() => vi.fn());

vi.mock("@google/genai", async (load) => ({
  ...await load<typeof import("@google/genai")>(),
  GoogleGenAI: class {
    models = { generateContent: gemini };
  },
}));

describe("Structured provider fallback", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    gemini.mockReset();
  });

  it("falls back to validated Groq output after invalid Gemini JSON", async () => {
    vi.stubEnv("GEMINI_API_KEY", "synthetic-test");
    vi.stubEnv("GROQ_API_KEY", "synthetic-test");
    gemini.mockResolvedValue({ text: '{"unexpected":true}' });
    const fallback = vi.fn(async () => Response.json({
      choices: [{ message: { content: '{"result":"grounded"}' } }],
    }));
    vi.stubGlobal("fetch", fallback);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await generateStructuredJson({
      systemPrompt: "Review supplied evidence.", userPrompt: "Synthetic test evidence.",
      schema: z.object({ result: z.string() }),
      geminiSchema: { type: Type.OBJECT, required: ["result"], properties: { result: { type: Type.STRING } } },
    });
    expect(result).toMatchObject({ provider: "groq", data: { result: "grounded" } });
    expect(gemini.mock.calls[0][0].config.abortSignal).toBeInstanceOf(AbortSignal);
    expect(fallback).toHaveBeenCalledWith(expect.stringContaining("api.groq.com"), expect.objectContaining({
      signal: expect.any(AbortSignal),
      body: expect.stringContaining("Required JSON schema outline"),
    }));
    expect(parseJsonWithZod('Here is the JSON:\n{"result":"ok"}\nDone.', z.object({ result: z.string() }))).toEqual({
      result: "ok",
    });
  });

  it("formats single-value and multi-value enums cleanly without embedded double quotes for Groq JSON outlines", () => {
    const outline = formatGeminiSchemaOutline(tailorResponseGeminiSchema) as {
      constraints: { grounding_mode: string };
      recommended_spacing_mode: string;
    };
    expect(outline.constraints.grounding_mode).toBe("strict_master_bank_only");
    expect(outline.recommended_spacing_mode).not.toContain('"');
  });

  it("AI-P0-19 & AI-P0-20: fallback receives sanitized prompt and provider exception PII never leaks into console warnings", async () => {
    vi.stubEnv("GEMINI_API_KEY", "synthetic-gemini-key");
    vi.stubEnv("GROQ_API_KEY", "synthetic-groq-key");

    gemini.mockRejectedValueOnce(
      new Error(
        "HTTP 429 provider echo: Zora zora.private@mail.test +91 98765 43210 Bearer secret-token-xyz"
      )
    );
    const fallback = vi.fn(async () =>
      Response.json({
        choices: [{ message: { content: '{"ok":true}' } }],
      })
    );
    vi.stubGlobal("fetch", fallback);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const sanitizedPrompt = JSON.stringify({
      draft_text: "[candidate] built APIs in [location]. Portfolio [link]",
    });
    const result = await generateStructuredJson({
      systemPrompt: "Improve phrasing.",
      userPrompt: sanitizedPrompt,
      schema: z.object({ ok: z.boolean() }),
    });

    expect(result.provider).toBe("groq");
    expect(fallback).toHaveBeenCalledTimes(1);
    const groqBody = String((fallback.mock.calls[0] as unknown as [string, RequestInit])[1].body ?? "");
    expect(groqBody).toContain("[candidate] built APIs in [location]. Portfolio [link]");
    expect(groqBody).not.toContain("Zora");
    expect(groqBody).not.toContain("zora.private@mail.test");
    expect(groqBody).not.toContain("secret-token-xyz");

    expect(warnSpy).toHaveBeenCalled();
    const logged = warnSpy.mock.calls.map((c) => JSON.stringify(c)).join("\n");
    for (const secret of [
      "Zora",
      "zora.private@mail.test",
      "98765 43210",
      "secret-token-xyz",
      "Bearer",
    ]) {
      expect(logged, `Provider warning leaked: ${secret}`).not.toContain(secret);
    }
    expect(logged).toContain("429");
    expect(logged.toLowerCase()).toContain("rate");
    expect(logged.toLowerCase()).toContain("retry");
  });
});

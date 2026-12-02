import "server-only";

import { GoogleGenAI, type Schema } from "@google/genai";
import { z } from "zod";

export type AIProviderName = "gemini" | "groq";

export class AIProviderConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIProviderConfigError";
  }
}

export class AIExecutionError extends Error {
  readonly attempts: Array<{ provider: AIProviderName; reason: string }>;

  constructor(
    message: string,
    attempts: Array<{ provider: AIProviderName; reason: string }>
  ) {
    super(message);
    this.name = "AIExecutionError";
    this.attempts = attempts;
  }
}

export interface GenerateStructuredOptions<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  geminiSchema?: Schema;
  temperature?: number;
}

export interface GenerateStructuredResult<T> {
  data: T;
  provider: AIProviderName;
  model: string;
}

/**
 * Extracts raw JSON from a model response, tolerating accidental markdown
 * ```json fences that open-weight models occasionally emit.
 */
export function parseJsonWithZod<T>(rawText: string, schema: z.ZodType<T>): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsed: unknown = JSON.parse(cleaned);
  return schema.parse(parsed);
}

async function callGeminiStructured<T>(
  options: GenerateStructuredOptions<T>
): Promise<GenerateStructuredResult<T>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AIProviderConfigError("GEMINI_API_KEY is not configured.");
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const ai = new GoogleGenAI({ apiKey });

  const response = await ai.models.generateContent({
    model,
    contents: options.userPrompt,
    config: {
      systemInstruction: options.systemPrompt,
      responseMimeType: "application/json",
      ...(options.geminiSchema ? { responseSchema: options.geminiSchema } : {}),
      temperature: options.temperature ?? 0.2,
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error("Gemini returned an empty response payload.");
  }

  const data = parseJsonWithZod(text, options.schema);
  return { data, provider: "gemini", model };
}

async function callGroqStructured<T>(
  options: GenerateStructuredOptions<T>
): Promise<GenerateStructuredResult<T>> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new AIProviderConfigError("GROQ_API_KEY is not configured.");
  }

  const model = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: options.temperature ?? 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `${options.systemPrompt}\nRespond strictly with a single valid JSON object.`,
        },
        {
          role: "user",
          content: options.userPrompt,
        },
      ],
    }),
    signal: AbortSignal.timeout(25_000),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new Error(
      `Groq API HTTP ${res.status}: ${bodyText.slice(0, 200) || "Request failed"}`
    );
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Groq returned an empty completion content.");
  }

  const data = parseJsonWithZod(content, options.schema);
  return { data, provider: "groq", model };
}

/**
 * Executes structured JSON generation using Gemini Free Tier Flash first and
 * automatically falls back to Groq Free Tier on missing key, rate limits,
 * transient failures, or schema mismatch.
 */
export async function generateStructuredJson<T>(
  options: GenerateStructuredOptions<T>
): Promise<GenerateStructuredResult<T>> {
  const attempts: Array<{ provider: AIProviderName; reason: string }> = [];

  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());

  if (!hasGemini && !hasGroq) {
    throw new AIProviderConfigError(
      "Neither GEMINI_API_KEY nor GROQ_API_KEY is configured."
    );
  }

  if (hasGemini) {
    try {
      return await callGeminiStructured(options);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unknown Gemini error";
      attempts.push({ provider: "gemini", reason });
      console.warn("[AIProvider] Gemini primary failed, evaluating fallback:", reason);
    }
  }

  if (hasGroq) {
    try {
      return await callGroqStructured(options);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unknown Groq error";
      attempts.push({ provider: "groq", reason });
      console.error("[AIProvider] Groq fallback failed:", reason);
    }
  }

  throw new AIExecutionError(
    "AI generation failed across all configured providers.",
    attempts
  );
}

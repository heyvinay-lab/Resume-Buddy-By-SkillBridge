import "server-only";

import { randomUUID } from "node:crypto";
import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { z } from "zod";

export type AIProviderName = "gemini" | "groq";

export class AIProviderConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIProviderConfigError";
  }
}

export class AIExecutionError extends Error {
  readonly attempts: Array<{ provider: AIProviderName }>;

  constructor(
    message: string,
    attempts: Array<{ provider: AIProviderName }>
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
 * ```json fences or brief preamble/suffix text around the outermost object.
 */
export function parseJsonWithZod<T>(rawText: string, schema: z.ZodType<T>): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      parsed = JSON.parse(cleaned.slice(start, end + 1));
    } else {
      throw new SyntaxError("Model output did not contain a valid JSON object.");
    }
  }
  return schema.parse(parsed);
}

type SafeAiErrorCategory =
  | "validation_error"
  | "syntax_error"
  | "timeout"
  | "rate_limited"
  | "auth_error"
  | "http_error"
  | "empty_response"
  | "config_error"
  | "privacy_error"
  | "network_error"
  | "provider_error"
  | "unknown_error";

interface SafeAiErrorSummary {
  provider: AIProviderName;
  correlationId: string;
  category: SafeAiErrorCategory;
  status?: number;
  retryable: boolean;
  zodIssues?: string[];
}

function extractSafeHttpStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as { status?: unknown; statusCode?: unknown; message?: unknown };
  for (const field of [candidate.status, candidate.statusCode]) {
    if (typeof field === "number" && Number.isInteger(field) && field >= 100 && field <= 599) {
      return field;
    }
  }
  if (typeof candidate.message === "string") {
    const match = candidate.message.match(/(?:\bHTTP\b|\bstatus\b)\s*:?\s*(\d{3})\b/i);
    if (match) {
      const code = Number(match[1]);
      if (Number.isInteger(code) && code >= 100 && code <= 599) {
        return code;
      }
    }
  }
  return undefined;
}

/**
 * Produces strictly PII-free operational error metadata for provider warnings.
 * Never logs raw exception messages, request bodies, headers, tokens, or candidate content.
 */
function summarizeAiError(
  error: unknown,
  provider: AIProviderName,
  correlationId: string
): SafeAiErrorSummary {
  if (error instanceof z.ZodError) {
    return {
      provider,
      correlationId,
      category: "validation_error",
      retryable: false,
      zodIssues: error.issues.slice(0, 4).map((issue) => {
        const safePath = issue.path
          .filter((seg) => typeof seg === "number" || /^[a-zA-Z0-9_]+$/.test(String(seg)))
          .join(".");
        return `${safePath || "root"}:${issue.code}`;
      }),
    };
  }
  if (error instanceof AIProviderConfigError) {
    return { provider, correlationId, category: "config_error", retryable: false };
  }
  if (error instanceof SyntaxError) {
    return { provider, correlationId, category: "syntax_error", retryable: true };
  }
  if (error instanceof Error) {
    const status = extractSafeHttpStatus(error);
    if (error.name === "AiPrivacyError") {
      return { provider, correlationId, category: "privacy_error", retryable: false };
    }
    if (error.name === "AbortError" || error.name === "TimeoutError" || status === 408) {
      return { provider, correlationId, category: "timeout", ...(status ? { status } : {}), retryable: true };
    }
    if (status === 429) {
      return { provider, correlationId, category: "rate_limited", status, retryable: true };
    }
    if (status === 401 || status === 403) {
      return { provider, correlationId, category: "auth_error", status, retryable: false };
    }
    if (status !== undefined) {
      return {
        provider,
        correlationId,
        category: "http_error",
        status,
        retryable: status >= 500,
      };
    }
    if (/empty (?:response|completion)/i.test(error.message)) {
      return { provider, correlationId, category: "empty_response", retryable: true };
    }
    if (error.name === "TypeError") {
      return { provider, correlationId, category: "network_error", retryable: true };
    }
    return { provider, correlationId, category: "provider_error", retryable: true };
  }
  return { provider, correlationId, category: "unknown_error", retryable: false };
}

export function formatGeminiSchemaOutline(schema: Schema, depth = 0): unknown {
  if (depth > 4) return "any";
  const nullable = schema.nullable ? " | null" : "";
  if (schema.enum?.length) {
    if (schema.enum.length === 1 && !nullable) {
      return schema.enum[0];
    }
    return `enum(${schema.enum.join(" | ")})${nullable}`;
  }
  if (schema.type === Type.OBJECT && schema.properties) {
    const req = new Set(schema.required ?? []);
    const out: Record<string, unknown> = {};
    for (const [k, prop] of Object.entries(schema.properties)) {
      const label = req.has(k) ? k : `${k}?`;
      out[label] = formatGeminiSchemaOutline(prop, depth + 1);
    }
    return out;
  }
  if (schema.type === Type.ARRAY && schema.items) {
    return [formatGeminiSchemaOutline(schema.items, depth + 1)];
  }
  const scalar =
    schema.type === Type.INTEGER ? "integer" :
    schema.type === Type.NUMBER ? "number" :
    schema.type === Type.BOOLEAN ? "boolean" : "string";
  return `${scalar}${nullable}`;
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
      abortSignal: AbortSignal.timeout(22_000),
      maxOutputTokens: 8192,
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
  const schemaHint = options.geminiSchema
    ? `\nRequired JSON schema outline:\n${JSON.stringify(formatGeminiSchemaOutline(options.geminiSchema))}`
    : "";
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: options.temperature ?? 0.2,
      max_completion_tokens: 8192,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `${options.systemPrompt}\nRespond strictly with a single valid JSON object matching the exact requested keys.${schemaHint}`,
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
    throw new Error(`Groq API returned HTTP ${res.status}.`);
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
  const attempts: Array<{ provider: AIProviderName }> = [];
  const correlationId = randomUUID().slice(0, 8);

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
      attempts.push({ provider: "gemini" });
      console.warn(
        "[AI] Provider request failed:",
        JSON.stringify(summarizeAiError(error, "gemini", correlationId))
      );
    }
  }

  if (hasGroq) {
    try {
      return await callGroqStructured(options);
    } catch (error) {
      attempts.push({ provider: "groq" });
      console.warn(
        "[AI] Provider request failed:",
        JSON.stringify(summarizeAiError(error, "groq", correlationId))
      );
    }
  }

  throw new AIExecutionError(
    "AI generation failed across all configured providers.",
    attempts
  );
}

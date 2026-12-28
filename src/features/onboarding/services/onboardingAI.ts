/**
 * Shared PII-stripping, grounding checks, and stale-response cancellation tokens
 * for optional V1 Onboarding writing assistance.
 */

import { sanitizePiiText, type PiiContactContext } from "@/lib/ai/sanitize-pii";
import type { CareerStageId } from "../data/careerStages";
import type { OnboardingAISuggestionMode } from "../schemas/onboardingSchema";

const NUMERIC_TOKEN_RE = /\b\d+(?:\.\d+)?%?\b/g;

export interface StripPiiInput {
  mode: OnboardingAISuggestionMode;
  text: string;
  targetRole?: string;
  careerStage?: CareerStageId | null;
  contextSkills?: string[];
  contact?: PiiContactContext;
  secondaryContact?: PiiContactContext;
}

function sanitizeAcrossContexts(
  raw: string,
  primary?: PiiContactContext,
  secondary?: PiiContactContext
): string {
  const opts = { includeLocation: true } as const;
  let value = sanitizePiiText(raw, primary, opts);
  if (secondary) {
    value = sanitizePiiText(value, secondary, opts);
  }
  return value;
}

export function stripPiiForOnboardingAI(input: StripPiiInput): {
  sanitizedText: string;
  targetRole: string;
  careerStage: CareerStageId | null;
  contextSkills: string[];
} {
  const sanitizedText = sanitizeAcrossContexts(
    input.text,
    input.contact,
    input.secondaryContact
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);

  return {
    sanitizedText,
    targetRole: sanitizeAcrossContexts(
      (input.targetRole ?? "").trim(),
      input.contact,
      input.secondaryContact
    ).slice(0, 120),
    careerStage: input.careerStage ?? null,
    contextSkills: (input.contextSkills ?? [])
      .map((s) =>
        sanitizeAcrossContexts(s.trim(), input.contact, input.secondaryContact)
      )
      .filter(Boolean)
      .slice(0, 15),
  };
}

/**
 * Rejects suggestions that introduce unverified numeric metrics, percentages,
 * years, or excessive inflated boilerplate that were absent in the user's input.
 */
export function verifyOnboardingAiSuggestion(
  originalText: string,
  candidateText: string,
  allowedContextText = ""
): { grounded: boolean; reason?: string } {
  const origClean = originalText.trim();
  const candClean = candidateText.trim();
  if (!candClean) {
    return { grounded: false, reason: "Suggestion was empty." };
  }

  const allowedSource = `${origClean} ${allowedContextText}`.toLowerCase();
  const allowedNumbers = new Set(allowedSource.match(NUMERIC_TOKEN_RE) ?? []);
  const candidateNumbers = candClean.match(NUMERIC_TOKEN_RE) ?? [];

  for (const token of candidateNumbers) {
    const bare = token.replace(/%$/, "");
    if (!allowedNumbers.has(token) && !allowedNumbers.has(bare)) {
      return {
        grounded: false,
        reason: `Unverified metric "${token}" was not in your original notes.`,
      };
    }
  }

  const lowerOrig = `${origClean} ${allowedContextText}`.toLowerCase();
  const lowerCand = candClean.toLowerCase();
  const forbiddenInflationPhrases = [
    "years of experience",
    "fortune 500",
    "single-handedly",
    "singlehandedly",
    "led a team of",
    "managed a team of",
    "million users",
  ];
  for (const phrase of forbiddenInflationPhrases) {
    if (lowerCand.includes(phrase) && !lowerOrig.includes(phrase)) {
      return {
        grounded: false,
        reason: `Suggestion added unverified seniority or scale claim ("${phrase}").`,
      };
    }
  }

  if (candClean.length > Math.max(460, origClean.length * 4.5)) {
    return {
      grounded: false,
      reason: "Suggestion expanded too far beyond stated facts.",
    };
  }

  return { grounded: true };
}

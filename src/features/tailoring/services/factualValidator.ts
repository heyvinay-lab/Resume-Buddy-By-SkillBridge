import { supportedWording } from "@/lib/ai/grounding";
import type {
  CareerEvidence,
  FollowUpAnswer,
} from "@/features/tailoring/schemas";

export interface FactualValidationResult {
  valid: boolean;
  reason?: string;
}

const RESTRICTED_DOMAIN_CLAIMS: ReadonlyArray<{
  pattern: RegExp;
  label: string;
}> = [
  { pattern: /\b(?:inbound\s+calls?|outbound\s+calls?|voice\s+bpo|call\s+center|telecaller)\b/i, label: "customer voice/call-center experience" },
  { pattern: /\b(?:csat|customer\s+satisfaction\s+score|aht|average\s+handle\s+time)\b/i, label: "customer support SLA/CSAT metric" },
  { pattern: /\b\d+\+?\s*years?\s+(?:of\s+)?(?:experience|work)\b/i, label: "years of experience duration" },
  { pattern: /\b(?:team\s+of\s+\d+|managed\s+\d+|led\s+\d+|supervised\s+\d+)\b/i, label: "team size / people management count" },
  { pattern: /\b(?:excellent\s+spoken\s+english|native\s+english|fluent\s+bilingual)\b/i, label: "unverified spoken fluency claim" },
  { pattern: /\b(?:certified|certification|license|licensed|rn|cpa|aws\s+certified|pmp)\b/i, label: "certification or license claim" },
  { pattern: /\b(?:product\s+manager|registered\s+nurse|chartered\s+accountant|senior\s+engineer)\b/i, label: "unverified role title claim" },
  { pattern: /\b(?:million\s+users|\$\d+|\d+x\s+revenue)\b/i, label: "revenue or scale figure" },
];

const GRADUATION_COMPLETED_RE =
  /\b(?:graduated|completed\s+b\.?tech|completed\s+degree|b\.?tech\s+graduate|alumni)\b/i;

function buildAuthorizedCorpus(
  evidencePool: CareerEvidence[],
  followUpAnswers: FollowUpAnswer[]
): string {
  const parts: string[] = [];
  for (const ev of evidencePool) {
    parts.push(
      ev.title,
      ev.subtitle ?? "",
      ev.statement,
      ev.technologies.join(" "),
      ev.responsibilities.join(" "),
      ev.verifiedMetrics.join(" "),
      ev.startDate ?? "",
      ev.endDate ?? ""
    );
  }
  for (const ans of followUpAnswers) {
    if (ans.status !== "answered" || ans.yesNo === false) continue;
    if (ans.textValue) parts.push(ans.textValue);
    if (ans.selectedOptions?.length) parts.push(ans.selectedOptions.join(" "));
    if (ans.numericValue !== undefined) parts.push(`${ans.numericValue} years`);
    if (ans.followUpDetails) {
      parts.push(...Object.values(ans.followUpDetails));
    }
    if (ans.prompt && ans.yesNo === true) {
      // Only concrete user-entered details count; never copy question metrics automatically
      parts.push(ans.followUpDetails?.responsibilities ?? "");
    }
  }
  return parts.filter(Boolean).join("\n");
}

function normalizeClaimText(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Independent Factual Validator checking AI proposals against full authorized
 * Career Evidence + user-confirmed follow-up answers before any edit reaches UI or DB.
 */
export function validateTailoringProposalClaim(params: {
  section: string;
  originalText: string;
  proposedText: string;
  evidencePool: CareerEvidence[];
  followUpAnswers?: FollowUpAnswer[];
  allowCrossEvidenceSynthesis?: boolean;
}): FactualValidationResult {
  const {
    section,
    originalText,
    proposedText,
    evidencePool,
    followUpAnswers = [],
    allowCrossEvidenceSynthesis = false,
  } = params;

  const cleanProp = proposedText.trim();
  const cleanOrig = originalText.trim();
  if (!cleanProp) {
    return { valid: false, reason: "Proposed text cannot be empty." };
  }

  const authorizedCorpus = buildAuthorizedCorpus(evidencePool, followUpAnswers);
  const authorizedLower = normalizeClaimText(authorizedCorpus);

  // 1. Protect ongoing degrees from being presented as completed
  const hasOngoingEducation = evidencePool.some(
    (e) =>
      e.sourceSection === "education" &&
      (e.isCurrent || /202[6-9]|203\d|expected/i.test(`${e.endDate ?? ""} ${e.statement}`))
  );
  if (
    hasOngoingEducation &&
    GRADUATION_COMPLETED_RE.test(cleanProp) &&
    !GRADUATION_COMPLETED_RE.test(authorizedLower)
  ) {
    return {
      valid: false,
      reason: "Cannot claim an ongoing qualification/degree as completed.",
    };
  }

  // 2. Reject high-risk domain/seniority/credential/metric inventions absent from source evidence
  for (const rule of RESTRICTED_DOMAIN_CLAIMS) {
    if (rule.pattern.test(cleanProp)) {
      const match = cleanProp.match(rule.pattern)?.[0]?.toLowerCase() ?? "";
      if (!rule.pattern.test(authorizedLower) && !authorizedLower.includes(match)) {
        return {
          valid: false,
          reason: `Rejected unverified ${rule.label} ("${match}").`,
        };
      }
    }
  }

  // 3. Reject newly introduced numeric metrics, counts, currencies, or percentages
  const allowedNums = new Set(
    (authorizedCorpus.toLowerCase().match(/[$€£₹]?\d[\d,]*(?:\.\d+)?[%+kmbx]?/g) ?? []).map((n) =>
      n.replace(/,/g, "")
    )
  );
  const propNums =
    cleanProp.toLowerCase().match(/[$€£₹]?\d[\d,]*(?:\.\d+)?[%+kmbx]?/g) ?? [];
  for (const rawNum of propNums) {
    const cleanNum = rawNum.replace(/,/g, "");
    if (!allowedNums.has(cleanNum)) {
      return {
        valid: false,
        reason: `Rejected unverified numeric figure "${rawNum}".`,
      };
    }
  }

  // 4. Token-level & leadership grounding via enhanced supportedWording
  const anchor = cleanOrig || authorizedCorpus.slice(0, 600);
  const groundingOk = supportedWording(
    anchor,
    cleanProp,
    allowCrossEvidenceSynthesis || section === "summary" ? authorizedCorpus : ""
  );
  if (!groundingOk) {
    return {
      valid: false,
      reason: "Proposed wording introduced unverified skills, facts, or role inflation beyond candidate evidence.",
    };
  }

  return { valid: true };
}

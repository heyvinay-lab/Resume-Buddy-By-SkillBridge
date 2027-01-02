const LEGACY_WORDING = [
  [/^utili[sz]ed\b/, "used"],
  [/^utili[sz]ing\b/, "using"],
  [/^assisted with\b/, "helped with"],
  [/^assisting with\b/, "helping with"],
] as const;

const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "to",
  "for",
  "of",
  "in",
  "on",
  "at",
  "by",
  "with",
  "from",
  "into",
  "across",
  "through",
  "via",
  "during",
  "while",
  "that",
  "which",
  "who",
  "as",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "have",
  "has",
  "had",
  "it",
  "its",
  "their",
  "our",
  "all",
  "covering",
  "including",
]);

const FILLER_TOKENS = new Set([
  "responsible",
  "duties",
  "included",
  "include",
  "tasked",
  "worked",
  "work",
  "working",
  "helped",
  "helping",
]);

const SUPPORTING_VERBS = new Set([
  "assist",
  "assisted",
  "assisting",
  "help",
  "helped",
  "helping",
  "support",
  "supported",
  "supporting",
  "contribute",
  "contributed",
  "contributing",
  "participate",
  "participated",
  "participating",
  "shadow",
  "shadowed",
  "observe",
  "observed",
]);

const OWNERSHIP_VERBS = new Set([
  "lead",
  "led",
  "leading",
  "spearhead",
  "spearheaded",
  "own",
  "owned",
  "owning",
  "pioneer",
  "pioneered",
  "found",
  "founded",
  "direct",
  "directed",
  "invent",
  "invented",
  "solely",
  "singlehandedly",
]);

const VERB_GROUPS: ReadonlyArray<ReadonlyArray<string>> = [
  [
    "utilize",
    "utilized",
    "utilizing",
    "utilise",
    "utilised",
    "utilising",
    "use",
    "used",
    "using",
    "leverage",
    "leveraged",
    "leveraging",
    "apply",
    "applied",
    "applying",
    "employ",
    "employed",
    "employing",
  ],
  [
    "assist",
    "assisted",
    "assisting",
    "help",
    "helped",
    "helping",
    "support",
    "supported",
    "supporting",
    "contribute",
    "contributed",
    "contributing",
    "aid",
    "aided",
  ],
  [
    "build",
    "built",
    "building",
    "develop",
    "developed",
    "developing",
    "implement",
    "implemented",
    "implementing",
    "create",
    "created",
    "creating",
    "engineer",
    "engineered",
    "engineering",
    "construct",
    "constructed",
    "deliver",
    "delivered",
    "delivering",
    "write",
    "wrote",
    "written",
    "writing",
    "author",
    "authored",
  ],
  [
    "improve",
    "improved",
    "improving",
    "optimize",
    "optimized",
    "optimizing",
    "optimise",
    "optimised",
    "optimising",
    "optimization",
    "streamline",
    "streamlined",
    "streamlining",
    "enhance",
    "enhanced",
    "enhancing",
    "accelerate",
    "accelerated",
  ],
  [
    "reduce",
    "reduced",
    "reducing",
    "cut",
    "lower",
    "lowered",
    "lowering",
    "decrease",
    "decreased",
    "decreasing",
    "minimize",
    "minimized",
    "minimizing",
  ],
  [
    "increase",
    "increased",
    "increasing",
    "grow",
    "grew",
    "growing",
    "raise",
    "raised",
    "expand",
    "expanded",
    "expanding",
  ],
  [
    "maintain",
    "maintained",
    "maintaining",
    "operate",
    "operated",
    "operating",
    "administer",
    "administered",
  ],
  [
    "test",
    "tested",
    "testing",
    "verify",
    "verified",
    "verifying",
    "validate",
    "validated",
    "validating",
    "validation",
  ],
  [
    "fix",
    "fixed",
    "fixing",
    "resolve",
    "resolved",
    "resolving",
    "debug",
    "debugged",
    "debugging",
    "troubleshoot",
    "troubleshooted",
    "troubleshooting",
  ],
  [
    "deploy",
    "deployed",
    "deploying",
    "ship",
    "shipped",
    "shipping",
    "release",
    "released",
    "releasing",
    "launch",
    "launched",
    "launching",
  ],
  [
    "analyze",
    "analyzed",
    "analyzing",
    "analyse",
    "analysed",
    "evaluate",
    "evaluated",
    "evaluating",
    "review",
    "reviewed",
    "reviewing",
    "audit",
    "audited",
    "auditing",
    "measure",
    "measured",
    "measuring",
  ],
  [
    "collaborate",
    "collaborated",
    "collaborating",
    "partner",
    "partnered",
    "partnering",
    "coordinate",
    "coordinated",
    "coordinating",
  ],
];

const VERB_CANONICAL = new Map<string, string>();
for (const group of VERB_GROUPS) {
  const canonical = `~${group[0]}`;
  for (const word of group) {
    VERB_CANONICAL.set(word, canonical);
  }
}

function normalized(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.$/, "");
}

function extractNumbers(text: string): string[] {
  const matches =
    text
      .normalize("NFKC")
      .toLowerCase()
      .match(/[$€£₹]?\d[\d,]*(?:\.\d+)?[%+kmbx]?/g) ?? [];
  return matches.map((m) => m.replace(/,/g, "")).sort();
}

function countNegations(text: string): number {
  const matches =
    text
      .normalize("NFKC")
      .toLowerCase()
      .match(
        /\b(?:not|never|no|none|neither|nor|without|except|unable|failed)\b|\b[a-z]+n['’]t\b/g
      ) ?? [];
  return matches.length;
}

function stemWord(token: string): string {
  const canon = VERB_CANONICAL.get(token);
  if (canon) return canon;
  if (token.length <= 4) return token;
  if (token.endsWith("ies") && token.length > 5) return `${token.slice(0, -3)}y`;
  if (token.endsWith("ied") && token.length > 5) return `${token.slice(0, -3)}y`;
  if (token.endsWith("ing") && token.length > 6) return token.slice(0, -3);
  if (token.endsWith("ed") && token.length > 5) return token.slice(0, -2);
  if (token.endsWith("es") && token.length > 5) return token.slice(0, -2);
  if (token.endsWith("s") && !token.endsWith("ss") && token.length > 4) {
    return token.slice(0, -1);
  }
  return token;
}

function extractNormalizedTokens(text: string): string[] {
  return (
    text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[’]/g, "'")
      .match(/[a-z0-9]+(?:[.+/#-][a-z0-9]+)*/g) ?? []
  );
}

function extractProperOrTechTokens(text: string): string[] {
  const raw = text.normalize("NFKC").match(/[A-Za-z0-9+#._/-]+/g) ?? [];
  const special: string[] = [];
  raw.forEach((word, index) => {
    const clean = word.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9+#]+$/g, "");
    if (!clean) return;
    const isProperMidSentence = index > 0 && /^[A-Z]/.test(clean);
    const hasInnerCapOrSymbol =
      /[a-z][A-Z]|[A-Z]{2,}|[+#/.]/.test(clean) && !/^\d+(\.\d+)?%?$/.test(clean);
    if (isProperMidSentence || hasInnerCapOrSymbol) {
      special.push(clean.toLowerCase());
    }
  });
  return special;
}

const BRIDGE_CONNECTORS = new Set([
  "candidate",
  "background",
  "experience",
  "exposure",
  "focused",
  "focus",
  "hands-on",
  "transferable",
  "practical",
  "foundation",
  "understanding",
  "knowledge",
  "skills",
  "skill",
  "tracking",
  "tracked",
  "delivery",
  "delivering",
  "collaboration",
  "collaborating",
  "communication",
  "documentation",
  "documented",
  "troubleshooting",
  "troubleshoot",
  "structured",
  "structure",
  "workflow",
  "workflows",
  "process",
  "processes",
  "management",
  "managing",
  "systems",
  "system",
  "technical",
  "software",
  "engineering",
  "remote",
  "client",
  "clients",
]);

/**
 * Validates that an AI wording rewrite strengthens clarity cleanly while remaining
 * strictly grounded in the original bullet/summary (and optional verified Career
 * Profile evidence context for cross-entry summary synthesis):
 *  - Zero invented numbers, counts, currencies, or percentages
 *  - Matching negation polarity
 *  - Zero supporting-to-leadership role inflation
 *  - Zero invented skills, technologies, companies, or unrelated claims
 *  - When `options.mode === "concise"`, allows stronger compression (dropping
 *    redundant parentheticals/secondary words) while keeping every remaining claim grounded.
 */
export function supportedWording(
  source: string,
  suggestion: string,
  additionalAllowedContext = "",
  options?: { mode?: "standard" | "concise" }
): boolean {
  if (!source.trim() || !suggestion.trim()) return false;
  const conciseMode = options?.mode === "concise";

  const simplifyLegacy = (text: string) => {
    const value = normalized(text);
    const rule = LEGACY_WORDING.find(([start]) => start.test(value));
    return rule ? value.replace(rule[0], rule[1]) : value;
  };
  if (simplifyLegacy(source) === simplifyLegacy(suggestion)) return true;

  const hasExtraContext = additionalAllowedContext.trim().length > 0;
  const groundedCorpus = hasExtraContext
    ? `${source}\n${additionalAllowedContext}`
    : source;

  // 1. Numeric/metric parity guard (zero invented numbers allowed; concise trims may omit redundant figures)
  const srcNums = extractNumbers(source);
  const allowedNumsSet = new Set(extractNumbers(groundedCorpus));
  const sugNums = extractNumbers(suggestion);
  if (!hasExtraContext && !conciseMode) {
    if (srcNums.length !== sugNums.length) return false;
    for (let i = 0; i < srcNums.length; i += 1) {
      if (srcNums[i] !== sugNums[i]) return false;
    }
  } else {
    for (const num of sugNums) {
      if (!allowedNumsSet.has(num)) return false;
    }
  }

  // 2. Polarity / negation guard
  if (!hasExtraContext && countNegations(source) !== countNegations(suggestion)) {
    return false;
  }

  const srcRawTokens = extractNormalizedTokens(source);
  const corpusRawTokens = extractNormalizedTokens(groundedCorpus);
  const sugRawTokens = extractNormalizedTokens(suggestion);
  if (sugRawTokens.length < (conciseMode ? 2 : 3)) return false;
  if (
    sugRawTokens.length >
    Math.max(srcRawTokens.length + 10, Math.ceil(srcRawTokens.length * 1.45))
  ) {
    return false;
  }

  // 3. Ownership / role inflation guard
  const corpusWordSet = new Set(corpusRawTokens);
  const hasSupportingRole = corpusRawTokens.some((t) => SUPPORTING_VERBS.has(t));
  if (hasSupportingRole) {
    const inflated = sugRawTokens.some(
      (t) => OWNERSHIP_VERBS.has(t) && !corpusWordSet.has(t)
    );
    if (inflated) return false;
  }

  // 4. Capitalized entity / technical token guard (must exist in source/profile evidence)
  const corpusLower = normalized(groundedCorpus);
  for (const entity of extractProperOrTechTokens(suggestion)) {
    if (
      STOPWORDS.has(entity) ||
      VERB_CANONICAL.has(entity) ||
      BRIDGE_CONNECTORS.has(entity)
    ) {
      continue;
    }
    const entityParts = entity.includes("/")
      ? entity.split("/").filter(Boolean)
      : [entity];
    const allEntityPartsGrounded = entityParts.every(
      (part) =>
        STOPWORDS.has(part) ||
        corpusWordSet.has(part) ||
        corpusLower.includes(part) ||
        (conciseMode &&
          ((part === "ai" && corpusLower.includes("artificial intelligence")) ||
            (part === "ml" && corpusLower.includes("machine learning")) ||
            (part === "dl" && corpusLower.includes("deep learning")) ||
            (part === "nlp" && corpusLower.includes("natural language processing")) ||
            ((part === "ci" || part === "cd") && corpusLower.includes("continuous integration")) ||
            ((part === "api" || part === "apis") && corpusLower.includes("application programming interface")) ||
            (part === "ui" && corpusLower.includes("user interface")) ||
            (part === "ux" && corpusLower.includes("user experience"))))
    );
    if (!corpusWordSet.has(entity) && !corpusLower.includes(entity) && !allEntityPartsGrounded) {
      return false;
    }
  }

  // 5. All content terms in suggestion must trace back to verified evidence tokens/stems
  const corpusStems = new Set(corpusRawTokens.map(stemWord));
  const sugContent = sugRawTokens.filter(
    (t) => !STOPWORDS.has(t) && !FILLER_TOKENS.has(t)
  );
  const srcContent = srcRawTokens.filter(
    (t) => !STOPWORDS.has(t) && !FILLER_TOKENS.has(t)
  );
  if (sugContent.length === 0 || srcContent.length === 0) return false;

  const isSingleTokenGrounded = (token: string): boolean => {
    if (STOPWORDS.has(token) || corpusWordSet.has(token)) return true;
    const stemmed = stemWord(token);
    if (corpusStems.has(stemmed)) return true;
    if (conciseMode) {
      if (
        (token === "app" || token === "apps") &&
        (corpusWordSet.has("application") || corpusWordSet.has("applications"))
      ) {
        return true;
      }
      if (token === "ai" && corpusLower.includes("artificial intelligence")) return true;
      if (token === "ml" && corpusLower.includes("machine learning")) return true;
      if (token === "dl" && corpusLower.includes("deep learning")) return true;
      if (token === "nlp" && corpusLower.includes("natural language processing")) return true;
      if (
        (token === "ci" || token === "cd" || token === "ci/cd") &&
        corpusLower.includes("continuous integration")
      ) {
        return true;
      }
      if (
        (token === "api" || token === "apis") &&
        corpusLower.includes("application programming interface")
      ) {
        return true;
      }
      if (token === "db" && corpusLower.includes("database")) return true;
      if (token === "ui" && corpusLower.includes("user interface")) return true;
      if (token === "ux" && corpusLower.includes("user experience")) return true;
      if (token === "skilled" && (corpusWordSet.has("skills") || corpusWordSet.has("skill") || corpusWordSet.has("experience") || corpusWordSet.has("specializing"))) {
        return true;
      }
    }
    if (hasExtraContext && BRIDGE_CONNECTORS.has(token)) return true;
    if (token.length >= 5) {
      const prefix = token.slice(0, 5);
      for (const s of corpusRawTokens) {
        if (s.startsWith(prefix)) return true;
      }
    }
    return false;
  };

  const isTokenGrounded = (token: string): boolean => {
    if (isSingleTokenGrounded(token)) return true;
    if (token.includes("/") || token.includes("-")) {
      const parts = token.split(/[/-]+/).filter(Boolean);
      if (parts.length > 1 && parts.every((part) => isSingleTokenGrounded(part))) {
        return true;
      }
    }
    return false;
  };

  for (const token of sugContent) {
    if (!isTokenGrounded(token)) return false;
  }

  // 6. Content retention floor: strict for single-bullet rewrites, broader when synthesizing across verified profile items
  const sugStems = new Set(sugContent.map(stemWord));
  let preservedCount = 0;
  for (const token of srcContent) {
    if (
      sugStems.has(stemWord(token)) ||
      sugContent.some((s) => s.length >= 5 && token.startsWith(s.slice(0, 5)))
    ) {
      preservedCount += 1;
    }
  }
  const minRetention = conciseMode
    ? hasExtraContext
      ? 0.14
      : 0.24
    : hasExtraContext
      ? 0.16
      : 0.58;
  return preservedCount / srcContent.length >= minRetention;
}

export function appearsInSource(
  source: string,
  candidate: string | null | undefined
): boolean {
  if (!candidate?.trim()) return false;
  const corpus = normalized(source);
  const value = normalized(candidate);
  if (!value) return false;
  let index = corpus.indexOf(value);
  while (index !== -1) {
    const left = corpus[index - 1] ?? "";
    const right = corpus[index + value.length] ?? "";
    if (
      (!/\p{L}|\p{N}/u.test(value[0]) || !/\p{L}|\p{N}/u.test(left)) &&
      (!/\p{L}|\p{N}/u.test(value.at(-1) ?? "") || !/\p{L}|\p{N}/u.test(right))
    ) {
      return true;
    }
    index = corpus.indexOf(value, index + 1);
  }
  return false;
}

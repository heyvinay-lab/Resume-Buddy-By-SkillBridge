export interface PiiContactContext {
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  location?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  portfolio_url?: string | null;
  social_links?: ReadonlyArray<{ url?: string | null }> | null;
}

export interface SanitizePiiOptions {
  /** Scrub known candidate location values from candidate-owned evidence text (keep false for JD text). */
  includeLocation?: boolean;
}

export class AiPrivacyError extends Error {
  constructor(message = "Could not sanitize candidate data safely for AI processing.") {
    super(message);
    this.name = "AiPrivacyError";
  }
}

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const MAILTO_TEL_RE = /\b(?:mailto|tel):[^\s,;)]+/gi;
const HTTP_URL_RE = /\bhttps?:\/\/[^\s,;)"'<>]+/gi;
const PROFILE_URL_RE =
  /\b(?:www\.)?(?:linkedin\.com\/in\/|github\.com\/(?!actions\b)|x\.com\/|twitter\.com\/|t\.me\/)[A-Za-z0-9_.-]+(?:\/[^\s,;)"'<>]*)?/gi;
// Bare-domain personal/portfolio URLs (explicit web TLDs; avoids matching Next.js, Node.js, ASP.NET, etc.)
const BARE_DOMAIN_URL_RE =
  /(?<![@\p{L}\p{N}_.-])(?:www\.)?[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.(?:com|org|io|dev|app|me|co|in|ai|xyz|site|tech|page|info|edu|gov|example|test|uk|de|fr|ch|ca|au|us|biz|pro|cloud|studio|design|work|link|bio|cv|online|store)(?:\/[^\s,;)"'<>]*)?(?![\p{L}\p{N}_])/giu;
const TECH_DOMAIN_EXCEPTIONS = new Set([
  "socket.io",
  "asp.net",
  "vb.net",
  "ado.net",
  "ml.net",
  "github.io",
  "react.dev",
  "nextjs.org",
  "vercel.com",
  "schema.org",
  "w3.org",
]);

// Matches explicit international prefixes, area parentheses, 3-group phones, or >=10-digit blocks
// without matching 4-digit year ranges like "2023-2024" or semver like "20.11".
const PHONE_RE =
  /(?:\+\d{1,3}[\s.-]?(?:\(?\d{2,5}\)?[\s.-]?){1,3}\d{3,4}|\(\d{3,5}\)[\s.-]?\d{3,4}[\s.-]?\d{3,4}|\b\d{3,4}[\s.-]\d{3,4}[\s.-]\d{3,4}\b|\b\d{10,12}\b)/g;

const PLACEHOLDER_RE = /\[(?:email|phone|link|candidate|location)\]/i;

const TECHNICAL_TERM_NAMES = new Set([
  "java", "javascript", "typescript", "python", "go", "golang", "rust", "ruby", "swift",
  "kotlin", "scala", "perl", "bash", "dart", "spark", "spring", "react", "next", "nuxt",
  "vue", "node", "flask", "django", "rails", "docker", "kubernetes", "linux", "git",
  "sql", "postgres", "postgresql", "redis", "aws", "azure", "gcp", "graphql", "rest",
  "cloud", "core", "edge", "data", "code", "test", "dev", "net", "web", "api", "app",
  "flow", "grid", "link", "heap", "stack", "hash", "tree", "port", "ping", "mock",
  "stub", "jest", "vite", "expo", "sass", "less", "html", "css", "json", "xml", "yaml",
]);

const AMBIGUOUS_NAME_SUBJECT_VERBS =
  "(?:built|developed|created|designed|engineered|implemented|led|managed|authored|wrote|shipped|launched|maintained|optimized|improved|contributed|worked|interned|studied|graduated|spearheaded|architected|delivered|deployed|migrated|automated|tested|debugged|analyzed|researched|collaborated|presented|mentored|is|was|has|lives|lived|based|focused|specializes|completed|earned|received|holds|joined|founded|co-founded|served|supported|coordinated|assisted|organized|solved|fixed|refactored|integrated|configured|secured|monitored|scaled|reduced|increased|achieved|seeks|aims|brings)";

const AMBIGUOUS_NAME_POSSESSIVE_NOUNS =
  "(?:work|resume|portfolio|experience|background|project|projects|role|contribution|contributions|contact|email|phone|profile|summary|skills|career|goal|team|codebase|services)";

const TECH_PRECEDING_WORD_RE =
  /(?:^|[\s,(/])(using|with|in|on|of|for|via|from|to|and|or|like|into|over|between|about|around)\s+$/i;

const EXPLICIT_PERSON_CUE_BEFORE_RE =
  /(?:^|[\s,;(])(?:contact|email|reach|call|author|candidate|by)\s+$/i;

function redactAmbiguousTechnicalName(text: string, fullName: string): string {
  const escaped = escapeRegExp(fullName);
  const tokenRe = new RegExp(`(?<![\\p{L}\\p{N}])(${escaped})(?![\\p{L}\\p{N}])`, "gu");
  const subjectVerbRe = new RegExp(`^\\s+${AMBIGUOUS_NAME_SUBJECT_VERBS}\\b`, "i");
  const possessiveRe = new RegExp(`^['’]s\\s+${AMBIGUOUS_NAME_POSSESSIVE_NOUNS}\\b`, "i");

  return text.replace(tokenRe, (match, _grp, offset: number, source: string) => {
    // Only consider capitalized / uppercase tokens (never lowercase prose/identifiers).
    const firstChar = match.charAt(0);
    if (firstChar === firstChar.toLowerCase() && firstChar !== firstChar.toUpperCase()) {
      return match;
    }
    const before = source.slice(Math.max(0, offset - 32), offset);
    const after = source.slice(offset + match.length, offset + match.length + 40);

    if (EXPLICIT_PERSON_CUE_BEFORE_RE.test(before)) {
      return "[candidate]";
    }
    if (possessiveRe.test(after)) {
      return "[candidate]";
    }
    if (subjectVerbRe.test(after) && !TECH_PRECEDING_WORD_RE.test(before)) {
      return "[candidate]";
    }
    return match;
  });
}

const COMMON_ENGLISH_NAMES = new Set([
  "will", "may", "mark", "hope", "chase", "grant", "page", "art", "grace", "max", "min",
  "ray", "rose", "bill", "frank", "bob", "pat", "sam", "joy", "faith", "dawn", "summer",
  "robin", "reed", "dean", "drew", "glen", "lane", "wade", "ward", "west", "north",
  "south", "east", "march", "april", "august", "june", "july", "sky", "star", "stone",
  "river", "forest", "field", "brook", "cliff", "cole", "dale", "earl", "ford", "hale",
  "hart", "hill", "hunt", "king", "lake", "lee", "long", "love", "miles", "mood", "moss",
  "pace", "park", "rich", "rice", "sage", "wood", "young", "zero",
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildBoundaryPattern(term: string, caseInsensitive: boolean): RegExp {
  const escaped = escapeRegExp(term).replace(/['’]/g, "['’]");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, caseInsensitive ? "giu" : "gu");
}

function addNormalizedUrlVariants(targets: Set<string>, raw?: string | null) {
  const cleaned = raw?.trim();
  if (!cleaned || cleaned.length < 5) return;
  targets.add(cleaned);
  const stripped = cleaned.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
  if (stripped.length >= 5) targets.add(stripped);
  const hostOnly = stripped.split("/")[0]?.trim();
  if (hostOnly && hostOnly.includes(".") && hostOnly.length >= 6) {
    targets.add(hostOnly);
  }
}

function extractLocationTerms(raw?: string | null): string[] {
  if (!raw) return [];
  const cleaned = raw.trim();
  if (!cleaned) return [];
  const terms = new Set<string>();
  if (cleaned.length >= 3) terms.add(cleaned);
  for (const part of cleaned.split(/[,/|]+/)) {
    const seg = part.trim();
    if (seg.length < 3) continue;
    const lower = seg.toLowerCase();
    if (TECHNICAL_TERM_NAMES.has(lower) || COMMON_ENGLISH_NAMES.has(lower)) continue;
    terms.add(seg);
  }
  return [...terms].sort((a, b) => b.length - a.length);
}

/**
 * Strips embedded contact identifiers (email, phone, HTTP/bare-domain URLs, personal
 * social/portfolio links, single-word and multi-word candidate names, and optionally
 * known candidate locations) from untrusted resume or JD text before AI calls.
 * Fails closed with AiPrivacyError instead of returning unsanitized input on error.
 */
export function sanitizePiiText(
  raw: string,
  context?: PiiContactContext,
  options?: SanitizePiiOptions
): string {
  if (typeof raw !== "string") {
    if (raw === null || raw === undefined) return "";
    throw new AiPrivacyError();
  }
  if (!raw) return "";

  try {
    let text = raw
      .replace(MAILTO_TEL_RE, "[link]")
      .replace(EMAIL_RE, "[email]")
      .replace(HTTP_URL_RE, "[link]")
      .replace(PROFILE_URL_RE, "[link]")
      .replace(BARE_DOMAIN_URL_RE, (match) => {
        const lowerHost = match.toLowerCase().replace(/^www\./, "").split("/")[0] ?? "";
        if (!match.includes("/") && TECH_DOMAIN_EXCEPTIONS.has(lowerHost)) {
          return match;
        }
        return "[link]";
      })
      .replace(PHONE_RE, "[phone]");

    if (context) {
      const email = context.email?.trim();
      if (email && email.length >= 5) {
        text = text.replace(new RegExp(escapeRegExp(email), "giu"), "[email]");
      }

      const phone = context.phone?.trim();
      if (phone && phone.replace(/\D/g, "").length >= 7) {
        text = text.replace(new RegExp(escapeRegExp(phone), "gi"), "[phone]");
        const digitsOnly = phone.replace(/\D/g, "");
        if (digitsOnly.length >= 7) {
          text = text.replace(new RegExp(escapeRegExp(digitsOnly), "g"), "[phone]");
        }
      }

      const urls = new Set<string>();
      addNormalizedUrlVariants(urls, context.linkedin_url);
      addNormalizedUrlVariants(urls, context.github_url);
      addNormalizedUrlVariants(urls, context.portfolio_url);
      for (const social of context.social_links ?? []) {
        addNormalizedUrlVariants(urls, social.url);
      }
      for (const url of [...urls].sort((a, b) => b.length - a.length)) {
        text = text.replace(new RegExp(escapeRegExp(url), "giu"), "[link]");
      }

      const fullName = context.full_name?.trim().replace(/\s+/g, " ");
      if (fullName && fullName.length >= 2) {
        const isMultiWord = fullName.includes(" ");
        const lowerName = fullName.toLowerCase();
        if (isMultiWord) {
          text = text.replace(buildBoundaryPattern(fullName, true), "[candidate]");
        } else if (TECHNICAL_TERM_NAMES.has(lowerName)) {
          const capitalized = fullName.charAt(0).toUpperCase() + fullName.slice(1);
          text = redactAmbiguousTechnicalName(text, capitalized);
          if (fullName !== capitalized) {
            text = redactAmbiguousTechnicalName(text, fullName);
          }
          const upper = fullName.toUpperCase();
          if (upper !== capitalized && upper !== fullName) {
            text = redactAmbiguousTechnicalName(text, upper);
          }
        } else if (COMMON_ENGLISH_NAMES.has(lowerName)) {
          // Preserve lowercase English words like "will scale"; redact capitalized name tokens only.
          const capitalized = fullName.charAt(0).toUpperCase() + fullName.slice(1);
          text = text.replace(buildBoundaryPattern(capitalized, false), "[candidate]");
          text = text.replace(buildBoundaryPattern(fullName.toUpperCase(), false), "[candidate]");
        } else {
          text = text.replace(buildBoundaryPattern(fullName, true), "[candidate]");
        }
      }

      if (options?.includeLocation) {
        for (const loc of extractLocationTerms(context.location)) {
          text = text.replace(buildBoundaryPattern(loc, true), "[location]");
        }
      }
    }

    return text;
  } catch (err) {
    if (err instanceof AiPrivacyError) throw err;
    throw new AiPrivacyError();
  }
}

export function hasPiiPlaceholder(text: string): boolean {
  return PLACEHOLDER_RE.test(text);
}

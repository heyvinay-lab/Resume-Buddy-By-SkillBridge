export interface PiiContactContext {
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  portfolio_url?: string | null;
  social_links?: ReadonlyArray<{ url?: string | null }> | null;
}

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const MAILTO_TEL_RE = /\b(?:mailto|tel):[^\s,;)]+/gi;
const PROFILE_URL_RE =
  /\b(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in\/|github\.com\/(?!actions\b)|x\.com\/|twitter\.com\/|t\.me\/)[A-Za-z0-9_.-]+(?:\/[^\s,;)]*)?/gi;
// Matches explicit international prefixes, area parentheses, 3-group phones, or >=9-digit phone blocks
// without matching 4-digit year ranges like "2023-2024".
const PHONE_RE =
  /(?:\+\d{1,3}[\s.-]?(?:\(?\d{2,5}\)?[\s.-]?){1,3}\d{3,4}|\(\d{3,5}\)[\s.-]?\d{3,4}[\s.-]?\d{3,4}|\b\d{3,4}[\s.-]\d{3,4}[\s.-]\d{3,4}\b|\b\d{10,12}\b)/g;
const PLACEHOLDER_RE = /\[(?:email|phone|link|candidate)\]/i;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function addNormalizedUrlVariants(targets: Set<string>, raw?: string | null) {
  const cleaned = raw?.trim();
  if (!cleaned || cleaned.length < 6) return;
  targets.add(cleaned);
  const stripped = cleaned.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
  if (stripped.length >= 6) targets.add(stripped);
}

/**
 * Strips embedded contact identifiers (email, phone, personal social/portfolio links,
 * and optional caller contact values) from untrusted resume or JD text before AI calls.
 */
export function sanitizePiiText(raw: string, context?: PiiContactContext): string {
  if (!raw) return "";
  let text = raw
    .replace(MAILTO_TEL_RE, "[link]")
    .replace(EMAIL_RE, "[email]")
    .replace(PROFILE_URL_RE, "[link]")
    .replace(PHONE_RE, "[phone]");

  if (context) {
    const email = context.email?.trim();
    if (email && email.length >= 5) {
      text = text.replace(new RegExp(escapeRegExp(email), "gi"), "[email]");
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
      text = text.replace(new RegExp(escapeRegExp(url), "gi"), "[link]");
    }
    const fullName = context.full_name?.trim();
    if (fullName && fullName.length >= 4 && fullName.includes(" ")) {
      text = text.replace(new RegExp(`\\b${escapeRegExp(fullName)}\\b`, "gi"), "[candidate]");
    }
  }

  return text;
}

export function hasPiiPlaceholder(text: string): boolean {
  return PLACEHOLDER_RE.test(text);
}

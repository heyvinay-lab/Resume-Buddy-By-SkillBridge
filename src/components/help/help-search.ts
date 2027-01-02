import type {
  HelpCategory,
  HelpFaqItem,
  HelpTextSegment,
} from "@/components/help/help-types";

/**
 * Bidirectional query synonyms so natural user vocabulary finds exact product terminology
 * purely client-side without external requests or dynamic regular expressions.
 */
const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ["cv", "resume", "resumes"],
  ["download", "export", "exports", "save"],
  ["print", "pdf", "printer"],
  ["upload", "import", "parse", "extract"],
  ["share", "sharing", "publish", "published", "public"],
  ["public url", "public link", "published link", "share link", "slug"],
  ["login", "log in", "signin", "sign in"],
  ["logout", "log out", "sign out"],
  ["password", "account security", "passcode"],
  ["job description", "tailoring", "tailor"],
  ["automatic fitting", "autofit", "auto fit", "smart auto fit"],
  ["appearance", "theme", "dark mode", "light mode"],
  ["word", "docx"],
  ["letter", "us letter"],
];

function stripEdgePunctuation(token: string): string {
  return token.replace(/^[^a-z0-9.#+/]+|[^a-z0-9.#+/]+$/gi, "");
}

function expandTermAlternatives(term: string): string[] {
  const alternatives = new Set<string>([term]);
  for (const group of SYNONYM_GROUPS) {
    if (group.some((member) => member === term || member.includes(term))) {
      for (const member of group) {
        alternatives.add(member);
      }
    }
  }
  return [...alternatives];
}

function collectPhraseExpansions(normalizedQuery: string): string[][] {
  const extras: string[][] = [];
  for (const group of SYNONYM_GROUPS) {
    for (const phrase of group) {
      if (phrase.includes(" ") && normalizedQuery.includes(phrase)) {
        extras.push([...group]);
        break;
      }
    }
  }
  return extras;
}

export function buildSearchTermGroups(rawQuery: string): string[][] {
  const normalized = rawQuery.trim().toLowerCase();
  if (!normalized) return [];

  const phraseGroups = collectPhraseExpansions(normalized);
  const rawTokens = normalized
    .split(/\s+/)
    .map(stripEdgePunctuation)
    .filter(Boolean);

  if (phraseGroups.length > 0) {
    const consumedPhraseTokens = new Set(
      phraseGroups.flatMap((group) =>
        group
          .filter((entry) => entry.includes(" ") && normalized.includes(entry))
          .flatMap((entry) => entry.split(/\s+/))
      )
    );
    const remaining = rawTokens
      .filter((token) => !consumedPhraseTokens.has(token))
      .map(expandTermAlternatives);
    return [...phraseGroups, ...remaining];
  }

  return rawTokens.map(expandTermAlternatives);
}

export function collectHighlightTerms(rawQuery: string): string[] {
  const groups = buildSearchTermGroups(rawQuery);
  if (groups.length === 0) return [];

  const flat = new Set<string>();
  for (const group of groups) {
    for (const term of group) {
      if (term.length >= 2) {
        flat.add(term);
      }
    }
  }

  // Sort longer matches first so multi-word or longer highlights win cleanly over sub-tokens
  return [...flat].sort((a, b) => b.length - a.length);
}

function itemSearchHaystack(categoryTitle: string, item: HelpFaqItem): {
  titleLower: string;
  bodyLower: string;
  fullLower: string;
} {
  const titleLower = item.question.toLowerCase();
  const bodyLower = [
    categoryTitle,
    item.answer,
    ...(item.steps ?? []),
    ...(item.keywords ?? []),
    item.action?.label ?? "",
  ]
    .join(" ")
    .toLowerCase();

  return {
    titleLower,
    bodyLower,
    fullLower: `${titleLower} ${bodyLower}`,
  };
}

export function filterHelpCategories(
  categories: readonly HelpCategory[],
  rawQuery: string
): HelpCategory[] {
  const normalized = rawQuery.trim().toLowerCase();
  if (!normalized) {
    return [...categories];
  }

  const termGroups = buildSearchTermGroups(normalized);
  if (termGroups.length === 0) {
    return [...categories];
  }

  const filtered: HelpCategory[] = [];

  for (const category of categories) {
    const categoryTitleLower = category.title.toLowerCase();
    const categoryMatchesAll = termGroups.every((group) =>
      group.some((alt) => categoryTitleLower.includes(alt))
    );

    const scoredItems: Array<{ item: HelpFaqItem; score: number }> = [];

    for (const item of category.items) {
      const { titleLower, fullLower } = itemSearchHaystack(category.title, item);
      const matchesAllGroups = termGroups.every((group) =>
        group.some((alt) => fullLower.includes(alt))
      );
      if (!matchesAllGroups) continue;

      let score = 0;
      if (titleLower.includes(normalized)) {
        score += 100;
      }
      for (const group of termGroups) {
        if (group.some((alt) => titleLower.includes(alt))) {
          score += 20;
        }
      }
      if (item.keywords?.some((kw) => kw.toLowerCase().includes(normalized))) {
        score += 8;
      }
      scoredItems.push({ item, score });
    }

    if (scoredItems.length > 0) {
      scoredItems.sort((a, b) => b.score - a.score);
      filtered.push({
        ...category,
        items: scoredItems.map((entry) => entry.item),
      });
    } else if (categoryMatchesAll) {
      filtered.push(category);
    }
  }

  return filtered;
}

export function countHelpMatches(categories: readonly HelpCategory[]): number {
  return categories.reduce((sum, category) => sum + category.items.length, 0);
}

/**
 * Splits `text` into plain and matched segments using literal substring checks
 * (never compiles untrusted user input as a RegExp and merges overlaps deterministically).
 */
export function splitHighlightSegments(
  text: string,
  highlightTerms: readonly string[]
): HelpTextSegment[] {
  if (!text || highlightTerms.length === 0) {
    return text ? [{ text, matched: false }] : [];
  }

  const lower = text.toLowerCase();
  const ranges: Array<[number, number]> = [];

  for (const term of highlightTerms) {
    const clean = term.toLowerCase();
    if (!clean) continue;

    let searchFrom = 0;
    while (searchFrom < lower.length) {
      const idx = lower.indexOf(clean, searchFrom);
      if (idx === -1) break;
      ranges.push([idx, idx + clean.length]);
      searchFrom = idx + clean.length;
    }
  }

  if (ranges.length === 0) {
    return [{ text, matched: false }];
  }

  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);

  const merged: Array<[number, number]> = [];
  for (const [start, end] of ranges) {
    const prev = merged[merged.length - 1];
    if (!prev || start > prev[1]) {
      merged.push([start, end]);
    } else if (end > prev[1]) {
      prev[1] = end;
    }
  }

  const segments: HelpTextSegment[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), matched: false });
    }
    segments.push({ text: text.slice(start, end), matched: true });
    cursor = end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), matched: false });
  }

  return segments;
}

/**
 * Pure, safe word-level inline diff utility (no raw HTML injection).
 * Computes normalized comparison and granular added/removed/equal segments
 * for the Onboarding AI Review Dialog.
 */

export type DiffTokenKind = "equal" | "added" | "removed";

export interface DiffToken {
  kind: DiffTokenKind;
  text: string;
}

export function normalizeComparableText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/[•*-]\s+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function areTextsEffectivelyEqual(
  original: string,
  candidate: string
): boolean {
  const a = normalizeComparableText(original);
  const b = normalizeComparableText(candidate);
  return a.length > 0 && a === b;
}

function tokenizeWordsAndSpaces(text: string): string[] {
  return text.match(/\S+|\s+/g) ?? [];
}

/**
 * Computes word-preserving inline diff tokens using Myers/LCS dynamic programming
 * on tokenized words (whitespace preserved for clean inline typography).
 */
export function computeWordDiff(
  originalText: string,
  suggestedText: string
): {
  tokens: DiffToken[];
  hasMeaningfulChange: boolean;
  addedCount: number;
  removedCount: number;
} {
  const orig = originalText.trim();
  const sugg = suggestedText.trim();

  if (areTextsEffectivelyEqual(orig, sugg)) {
    return {
      tokens: orig ? [{ kind: "equal", text: sugg || orig }] : [],
      hasMeaningfulChange: false,
      addedCount: 0,
      removedCount: 0,
    };
  }

  if (!orig) {
    return {
      tokens: sugg ? [{ kind: "added", text: sugg }] : [],
      hasMeaningfulChange: Boolean(sugg),
      addedCount: sugg ? 1 : 0,
      removedCount: 0,
    };
  }

  if (!sugg) {
    return {
      tokens: [{ kind: "removed", text: orig }],
      hasMeaningfulChange: true,
      addedCount: 0,
      removedCount: 1,
    };
  }

  const a = tokenizeWordsAndSpaces(orig);
  const b = tokenizeWordsAndSpaces(sugg);

  // Guard pathological huge inputs cleanly
  if (a.length * b.length > 160_000) {
    return {
      tokens: [
        { kind: "removed", text: orig },
        { kind: "equal", text: " " },
        { kind: "added", text: sugg },
      ],
      hasMeaningfulChange: true,
      addedCount: 1,
      removedCount: 1,
    };
  }

  const m = a.length;
  const n = b.length;
  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    const row = dp[i];
    const nextRow = dp[i + 1];
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        row[j] = 1 + nextRow[j + 1];
      } else {
        row[j] = nextRow[j] >= row[j + 1] ? nextRow[j] : row[j + 1];
      }
    }
  }

  const raw: DiffToken[] = [];
  let i = 0;
  let j = 0;
  let addedCount = 0;
  let removedCount = 0;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ kind: "equal", text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      if (a[i].trim().length > 0) removedCount++;
      raw.push({ kind: "removed", text: a[i] });
      i++;
    } else {
      if (b[j].trim().length > 0) addedCount++;
      raw.push({ kind: "added", text: b[j] });
      j++;
    }
  }

  while (i < m) {
    if (a[i].trim().length > 0) removedCount++;
    raw.push({ kind: "removed", text: a[i] });
    i++;
  }

  while (j < n) {
    if (b[j].trim().length > 0) addedCount++;
    raw.push({ kind: "added", text: b[j] });
    j++;
  }

  // Coalesce adjacent tokens of same kind for clean DOM output
  const merged: DiffToken[] = [];
  for (const token of raw) {
    const last = merged[merged.length - 1];
    if (last && last.kind === token.kind) {
      last.text += token.text;
    } else {
      merged.push({ ...token });
    }
  }

  return {
    tokens: merged,
    hasMeaningfulChange: addedCount > 0 || removedCount > 0,
    addedCount,
    removedCount,
  };
}

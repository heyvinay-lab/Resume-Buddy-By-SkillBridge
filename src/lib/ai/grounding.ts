const wording = [
  [/^utili[sz]ed\b/, "used"], [/^utili[sz]ing\b/, "using"],
  [/^assisted with\b/, "helped with"], [/^assisting with\b/, "helping with"],
] as const;

function normalized(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/\.$/, "");
}

export function supportedWording(source: string, suggestion: string): boolean {
  if (!source.trim() || !suggestion.trim()) return false;
  const simplify = (text: string) => {
    const value = normalized(text);
    const rule = wording.find(([start]) => start.test(value));
    return rule ? value.replace(rule[0], rule[1]) : value;
  };

  // Preserve digit grouping and sentence order. Only the tightly scoped opening
  // verb substitutions above can change lexical content.
  return simplify(source) === simplify(suggestion);
}

export function appearsInSource(source: string, candidate: string | null | undefined): boolean {
  if (!candidate?.trim()) return false;
  const corpus = normalized(source);
  const value = normalized(candidate);
  if (!value) return false;
  let index = corpus.indexOf(value);
  while (index !== -1) {
    const left = corpus[index - 1] ?? "";
    const right = corpus[index + value.length] ?? "";
    if ((!/\p{L}|\p{N}/u.test(value[0]) || !/\p{L}|\p{N}/u.test(left)) &&
        (!/\p{L}|\p{N}/u.test(value.at(-1) ?? "") || !/\p{L}|\p{N}/u.test(right))) return true;
    index = corpus.indexOf(value, index + 1);
  }
  return false;
}

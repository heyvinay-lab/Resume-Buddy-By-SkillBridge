/**
 * Formats a project heading (`title – subtitle`) while avoiding duplicate suffix
 * rendering when `title` already contains or ends with `subtitle` (case-insensitive).
 */
export function formatProjectHeading(
  title: string,
  subtitle: string | null | undefined
): string {
  const cleanTitle = title.trim();
  const cleanSubtitle = subtitle?.trim() ?? "";

  if (!cleanSubtitle) {
    return cleanTitle;
  }

  if (cleanTitle.toLowerCase().includes(cleanSubtitle.toLowerCase())) {
    return cleanTitle;
  }

  return `${cleanTitle} – ${cleanSubtitle}`;
}

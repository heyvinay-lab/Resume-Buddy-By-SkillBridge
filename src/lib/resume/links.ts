const BARE_DOMAIN_RE =
  /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?::\d{1,5})?(?:[/?#][^\s]*)?$/i;

export function safeResumeUrl(candidate: string | null | undefined): string | undefined {
  const trimmed = candidate?.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return;

  if (/^mailto:/i.test(trimmed)) {
    const address = trimmed.slice(7).trim();
    if (/^[^\s@<>"?#]+@[^\s@<>"?#]+\.[^\s@<>"?#]+$/.test(address)) {
      return `mailto:${address}`;
    }
    return;
  }

  if (!/^https?:\/\//i.test(trimmed)) return;
  try {
    const url = new URL(trimmed);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return;
  }
}

export function normalizeImportedUrl(candidate: string | null | undefined): string | null {
  const trimmed = candidate?.trim();
  if (!trimmed || trimmed.length > 500 || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    return null;
  }

  const direct = safeResumeUrl(trimmed);
  if (direct) return direct.length <= 500 ? direct : null;

  // Never upgrade non-http protocols (e.g. javascript:, data:, file:).
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return null;
  }

  if (!trimmed.includes(" ") && BARE_DOMAIN_RE.test(trimmed)) {
    const normalized = safeResumeUrl(`https://${trimmed.replace(/^\/+/, "")}`);
    return normalized && normalized.length <= 500 ? normalized : null;
  }

  return null;
}

export function formatLinkLabel(url: string): string {
  return url.replace(/^(https?:\/\/(www\.)?|mailto:)/i, "").replace(/\/$/, "");
}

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

export function formatLinkLabel(url: string): string {
  return url.replace(/^(https?:\/\/(www\.)?|mailto:)/i, "").replace(/\/$/, "");
}

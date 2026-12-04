export function safeResumeUrl(candidate: string | null | undefined): string | undefined {
  if (!candidate || !/^https?:\/\//i.test(candidate)) return;
  try {
    const url = new URL(candidate);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return;
  }
}

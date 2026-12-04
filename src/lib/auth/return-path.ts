const ALLOWED = [
  /^\/create(?:\?mode=(blank|import|tailor))?$/,
  /^\/(dashboard|profile|tailor|onboarding|settings|published)$/,
  /^\/resumes\/[0-9a-f-]{36}(?:\?view=(preview|share))?$/i,
];

export function resolveSignInReturn(candidate: unknown): string {
  return typeof candidate === "string" && ALLOWED.some((pattern) => pattern.test(candidate))
    ? candidate
    : "/dashboard";
}

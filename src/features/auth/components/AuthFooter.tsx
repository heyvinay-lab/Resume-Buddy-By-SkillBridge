import Link from "next/link";

export function AuthFooter() {
  return (
    <p className="mx-auto max-w-[34ch] text-balance pt-2 text-center text-xs leading-relaxed text-ink-muted">
      By continuing, you agree to our{" "}
      <Link
        href="/terms"
        prefetch={false}
        className="whitespace-nowrap font-medium text-accent underline decoration-accent/40 underline-offset-3 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:text-emerald-300 dark:hover:text-emerald-200"
      >
        Terms
      </Link>{" "}
      and acknowledge our{" "}
      <Link
        href="/privacy"
        prefetch={false}
        className="whitespace-nowrap font-medium text-accent underline decoration-accent/40 underline-offset-3 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:text-emerald-300 dark:hover:text-emerald-200"
      >
        Privacy Policy
      </Link>
      .
    </p>
  );
}

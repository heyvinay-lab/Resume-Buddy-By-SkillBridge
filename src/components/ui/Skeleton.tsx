import type { HTMLAttributes } from "react";

/**
 * Accessible, reduced-motion-safe skeleton placeholder matching final geometry
 * without harsh continuous shimmer for `prefers-reduced-motion: reduce`.
 */
export function Skeleton({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={`motion-safe:animate-pulse rounded-md bg-border/55 dark:bg-white/[0.08] ${className}`}
      {...props}
    />
  );
}

interface StatusPillProps {
  label: string;
  active?: boolean;
}

export function StatusPill({ label, active = false }: StatusPillProps) {
  return (
    <span
      className={
        active
          ? "inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-semibold tracking-wide text-accent dark:border-purple-400/25 dark:text-purple-300"
          : "inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold tracking-wide text-ink-muted"
      }
    >
      <span
        className={
          active
            ? "h-1.5 w-1.5 rounded-full bg-accent dark:bg-purple-400"
            : "h-1.5 w-1.5 rounded-full bg-ink-muted/60"
        }
      />
      {label}
    </span>
  );
}

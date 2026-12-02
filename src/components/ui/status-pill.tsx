interface StatusPillProps {
  label: string;
  active?: boolean;
}

export function StatusPill({ label, active = false }: StatusPillProps) {
  return (
    <span
      className={
        active
          ? "inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-semibold tracking-wide text-accent"
          : "inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold tracking-wide text-ink-muted"
      }
    >
      <span
        className={
          active
            ? "h-1.5 w-1.5 rounded-full bg-accent"
            : "h-1.5 w-1.5 rounded-full bg-stone-400"
        }
      />
      {label}
    </span>
  );
}

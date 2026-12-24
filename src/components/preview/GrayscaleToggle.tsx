"use client";

interface GrayscaleToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  fullWidth?: boolean;
}

export function GrayscaleToggle({
  checked,
  onChange,
  fullWidth = false,
}: GrayscaleToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label="Grayscale preview"
      onClick={() => onChange(!checked)}
      className={`inline-flex min-h-11 items-center gap-2.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399]/60 ${
        fullWidth
          ? "w-full justify-between px-1 hover:bg-transparent"
          : "text-[#64748B] hover:bg-[#F7F8FA] hover:text-[#171717] dark:text-ink-muted dark:hover:bg-white/[0.06] dark:hover:text-ink"
      }`}
    >
      <span
        className={
          checked
            ? "font-medium text-[#171717] dark:text-ink"
            : "text-[#64748B] dark:text-ink-muted"
        }
      >
        Grayscale
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-150 ${
          checked
            ? "border-[#34D399] bg-[#34D399]"
            : "border-[#D1D5DB] bg-[#E5E7EB] dark:border-white/[0.16] dark:bg-white/[0.14]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
            checked ? "translate-x-4" : "translate-x-0.5"
          }`}
        />
      </span>
    </button>
  );
}

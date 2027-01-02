"use client";

import type { RefObject } from "react";
import { Search, X } from "lucide-react";

export function HelpSearchInput({
  inputRef,
  value,
  onChange,
  onClear,
  matchCount,
}: {
  inputRef?: RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  matchCount: number;
}) {
  const hasQuery = value.trim().length > 0;

  return (
    <div className="scroll-mt-24">
      <div
        role="search"
        aria-label="Search Help Center"
        className="relative flex items-center"
      >
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 h-[18px] w-[18px] text-ink-muted sm:left-4"
        />
        <input
          ref={inputRef}
          type="text"
          role="searchbox"
          aria-label="Search for help"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && value) {
              event.preventDefault();
              onClear();
            }
          }}
          placeholder="Search questions, features and solutions..."
          autoComplete="off"
          spellCheck={false}
          className={`h-[50px] w-full rounded-2xl border border-border bg-surface pl-10 text-base text-ink shadow-2xs placeholder:text-ink-muted/75 transition-colors duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 sm:pl-11 dark:border-white/[0.1] dark:bg-surface dark:focus:border-emerald-400 ${
            value ? "pr-12" : "pr-3.5 sm:pr-12"
          }`}
        />

        {value ? (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear search"
            className="absolute right-1.5 inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-muted transition-colors duration-150 hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.96] dark:hover:bg-white/[0.06]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            title="Press / to focus search"
            className="pointer-events-none absolute right-3.5 hidden h-6 min-w-6 items-center justify-center rounded-md border border-border bg-canvas px-1.5 font-mono text-xs font-medium text-ink-muted sm:inline-flex dark:border-white/[0.1] dark:bg-[#0F0F15]"
          >
            /
          </kbd>
        )}
      </div>

      {hasQuery ? (
        <p
          aria-live="polite"
          className="mt-2 px-1 text-xs font-medium tabular-nums text-ink-muted"
        >
          {matchCount === 1
            ? "1 matching question"
            : `${matchCount} matching questions`}
        </p>
      ) : null}
    </div>
  );
}

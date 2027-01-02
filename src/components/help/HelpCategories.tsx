"use client";

import type { HelpCategory } from "@/components/help/help-types";

export function HelpCategories({
  categories,
  activeCategoryId,
  onSelectCategory,
}: {
  categories: readonly HelpCategory[];
  activeCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
}) {
  if (categories.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label="Help categories"
      className="rb-thin-scroll -mx-4 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0"
    >
      <div className="flex w-max items-center gap-2 sm:w-auto sm:flex-wrap">
        {categories.map((category) => {
          const isActive = category.id === activeCategoryId;
          return (
            <button
              key={category.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectCategory(category.id)}
              className={`relative inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-full border px-4 text-[13px] font-medium transition-colors duration-180 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.98] motion-reduce:duration-0 sm:min-h-9 sm:px-3.5 sm:text-sm ${
                isActive
                  ? "border-accent/35 bg-accent-soft text-accent dark:border-emerald-400/35 dark:bg-emerald-500/16 dark:text-emerald-300"
                  : "border-border bg-surface text-ink-muted hover:border-border hover:bg-canvas/70 hover:text-ink dark:border-white/[0.1] dark:bg-surface dark:hover:bg-white/[0.04]"
              }`}
            >
              {category.navLabel}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

"use client";

import {
  ChevronDown,
  Download,
  Globe,
  Rocket,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { HelpAnswer } from "@/components/help/HelpAnswer";
import { HelpHighlightedText } from "@/components/help/HelpHighlightedText";
import type { HelpCategory, HelpIconName } from "@/components/help/help-types";

const CATEGORY_ICONS: Record<HelpIconName, typeof Rocket> = {
  rocket: Rocket,
  sliders: SlidersHorizontal,
  download: Download,
  globe: Globe,
  shield: ShieldCheck,
};

export function HelpCategoryCard({
  category,
  expandedIds,
  onToggleItem,
  highlightTerms = [],
}: {
  category: HelpCategory;
  expandedIds: ReadonlySet<string>;
  onToggleItem: (id: string) => void;
  highlightTerms?: readonly string[];
}) {
  const Icon = CATEGORY_ICONS[category.icon];
  const headingId = `help-cat-${category.id}`;

  return (
    <section
      id={`help-cat-section-${category.id}`}
      data-help-category={category.id}
      aria-labelledby={headingId}
      className="scroll-mt-24 overflow-hidden rounded-[18px] border border-border bg-surface shadow-2xs dark:border-white/[0.08]"
    >
      <div className="flex min-h-[50px] items-center gap-2.5 border-b border-border/75 bg-canvas/35 px-5 py-3 sm:px-6 dark:border-white/[0.07] dark:bg-white/[0.02]">
        <Icon
          aria-hidden="true"
          className="h-[18px] w-[18px] shrink-0 text-accent dark:text-emerald-300"
        />
        <h2
          id={headingId}
          className="text-base font-semibold tracking-tight text-ink"
        >
          {category.title}
        </h2>
      </div>

      <div className="divide-y divide-border/70 dark:divide-white/[0.07]">
        {category.items.map((item) => {
          const isOpen = expandedIds.has(item.id);
          const buttonId = `help-q-${item.id}`;
          const panelId = `help-a-${item.id}`;

          return (
            <div
              key={item.id}
              id={`help-item-${item.id}`}
              className="scroll-mt-24"
            >
              <h3>
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => onToggleItem(item.id)}
                  className={`flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors duration-150 active:duration-[90ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/50 sm:px-6 ${
                    isOpen
                      ? "bg-accent-soft/65 text-accent dark:bg-emerald-500/12 dark:text-emerald-200"
                      : "text-ink hover:bg-accent-soft/30 active:bg-canvas dark:hover:bg-white/[0.03] dark:active:bg-white/[0.05]"
                  }`}
                >
                  <span className="text-[15px] font-medium leading-snug sm:text-base">
                    <HelpHighlightedText
                      text={item.question}
                      terms={highlightTerms}
                    />
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-[17px] w-[17px] shrink-0 transition-transform duration-[180ms] ease-out motion-reduce:duration-0 ${
                      isOpen
                        ? "rotate-180 text-accent dark:text-emerald-300"
                        : "text-ink-muted"
                    }`}
                  />
                </button>
              </h3>

              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                className={`grid transition-[grid-template-rows,opacity,visibility] duration-200 ease-out motion-reduce:duration-0 ${
                  isOpen
                    ? "visible grid-rows-[1fr] opacity-100"
                    : "invisible grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <HelpAnswer
                    item={item}
                    isOpen={isOpen}
                    highlightTerms={highlightTerms}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, SearchX } from "lucide-react";
import { HelpCategories } from "@/components/help/HelpCategories";
import { HelpCategoryCard } from "@/components/help/HelpCategoryCard";
import { HelpSearchInput } from "@/components/help/HelpSearchInput";
import { HelpSupportCard } from "@/components/help/HelpSupportCard";
import {
  collectHighlightTerms,
  countHelpMatches,
  filterHelpCategories,
  HELP_CATEGORIES,
  resolveHelpDeepLinkId,
} from "@/components/help/help-data";
import { SecondaryPageLayout } from "@/components/layout/SecondaryPageLayout";

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return target.isContentEditable || Boolean(target.closest('[contenteditable="true"]'));
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function HelpCenterWorkspace({
  supportHref,
}: {
  supportHref?: string;
}) {
  const [query, setQuery] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    HELP_CATEGORIES[0]?.id ?? "getting-started"
  );

  const searchInputRef = useRef<HTMLInputElement>(null);
  const manualScrollLockUntilRef = useRef(0);

  const filteredCategories = useMemo(
    () => filterHelpCategories(HELP_CATEGORIES, query),
    [query]
  );

  const matchCount = useMemo(
    () => countHelpMatches(filteredCategories),
    [filteredCategories]
  );

  const highlightTerms = useMemo(() => collectHighlightTerms(query), [query]);

  const effectiveActiveCategoryId = filteredCategories.some(
    (category) => category.id === activeCategoryId
  )
    ? activeCategoryId
    : filteredCategories[0]?.id ?? "";

  const toggleItem = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleSelectCategory = useCallback((categoryId: string) => {
    setActiveCategoryId(categoryId);
    if (typeof document === "undefined") return;
    const sectionEl = document.getElementById(`help-cat-section-${categoryId}`);
    if (!sectionEl) return;

    manualScrollLockUntilRef.current = Date.now() + 900;
    sectionEl.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  }, []);

  // Global "/" shortcut focuses Help search input outside editable elements
  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "/" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isEditableElement(event.target)
      ) {
        return;
      }
      const input = searchInputRef.current;
      if (!input) return;
      event.preventDefault();
      input.focus();
      const len = input.value.length;
      input.setSelectionRange?.(len, len);
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  // Support shareable FAQ hash deep links (/help#download-pdf, etc.) cleanly
  useEffect(() => {
    const openFromHash = () => {
      const targetId = resolveHelpDeepLinkId(window.location.hash);
      if (!targetId) return;

      setQuery("");
      setExpandedIds((prev) => {
        if (prev.has(targetId)) return prev;
        const next = new Set(prev);
        next.add(targetId);
        return next;
      });

      const ownerCategory = HELP_CATEGORIES.find((cat) =>
        cat.items.some((item) => item.id === targetId)
      );
      if (ownerCategory) {
        setActiveCategoryId(ownerCategory.id);
      }

      manualScrollLockUntilRef.current = Date.now() + 900;
      window.requestAnimationFrame(() => {
        const el = document.getElementById(`help-item-${targetId}`);
        if (!el) return;
        el.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "start",
        });
      });
    };

    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);

  // Track visible category cleanly during scroll without triggering refetches or history mutations
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const sectionEls = Array.from(
      document.querySelectorAll<HTMLElement>("[data-help-category]")
    );
    if (sectionEls.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < manualScrollLockUntilRef.current) return;
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top
          );
        const topId = visible[0]?.target.getAttribute("data-help-category");
        if (topId) {
          setActiveCategoryId(topId);
        }
      },
      {
        rootMargin: "-90px 0px -55% 0px",
        threshold: 0.05,
      }
    );

    for (const el of sectionEls) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [filteredCategories]);

  return (
    <SecondaryPageLayout
      title="Help Center"
      skipToId="help-main"
      skipLabel="Skip to help articles"
      backExcludePrefix="/help"
      publicMode
    >
      <div>
        <HelpSearchInput
          inputRef={searchInputRef}
          value={query}
          onChange={setQuery}
          onClear={() => setQuery("")}
          matchCount={matchCount}
        />

        {filteredCategories.length > 0 ? (
          <div className="mt-4">
            <HelpCategories
              categories={filteredCategories}
              activeCategoryId={effectiveActiveCategoryId}
              onSelectCategory={handleSelectCategory}
            />
          </div>
        ) : null}

        <div className={filteredCategories.length > 0 ? "mt-6 space-y-5" : "mt-6 space-y-5"}>
          {filteredCategories.length > 0 ? (
            filteredCategories.map((category) => (
              <HelpCategoryCard
                key={category.id}
                category={category}
                expandedIds={expandedIds}
                onToggleItem={toggleItem}
                highlightTerms={highlightTerms}
              />
            ))
          ) : (
            <section
              aria-live="polite"
              className="rounded-[18px] border border-border bg-surface px-5 py-10 text-center shadow-2xs sm:px-6 dark:border-white/[0.08]"
            >
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-border/80 bg-canvas text-ink-muted dark:border-white/[0.08] dark:bg-[#0F0F15]">
                <SearchX aria-hidden="true" className="h-[18px] w-[18px]" />
              </div>
              <h2 className="mt-3 font-display text-base font-semibold text-ink">
                No matching questions
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Try a different keyword or browse all topics.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="inline-flex min-h-10 items-center justify-center rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors duration-150 hover:border-accent/45 hover:bg-canvas hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.98] sm:min-h-9 dark:border-white/[0.12] dark:bg-white/[0.04] dark:hover:text-emerald-300"
                >
                  Clear search
                </button>
                {supportHref ? (
                  <a
                    href={supportHref}
                    className="group inline-flex min-h-10 items-center gap-1.5 px-2 text-xs font-medium text-accent transition-colors duration-150 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:min-h-9 dark:text-emerald-300"
                  >
                    <span>Contact support</span>
                    <ArrowRight
                      aria-hidden="true"
                      className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none"
                    />
                  </a>
                ) : null}
              </div>
            </section>
          )}

          {supportHref ? <HelpSupportCard supportHref={supportHref} /> : null}
        </div>
      </div>
    </SecondaryPageLayout>
  );
}

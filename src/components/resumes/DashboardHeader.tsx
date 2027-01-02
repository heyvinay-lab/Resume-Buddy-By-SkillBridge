"use client";

import { motion, useReducedMotion } from "framer-motion";
import { CheckSquare, ChevronDown, Search, X } from "lucide-react";
import { useRef } from "react";
import { SNAPPY_SPRING } from "@/lib/motion";
import {
  parseDashboardFilter,
  type DashboardFilter,
  type DashboardSort,
} from "@/lib/resume/dashboard-filter";

export { parseDashboardFilter, type DashboardFilter, type DashboardSort };

export interface DashboardFilterTab {
  key: DashboardFilter;
  label: string;
  count?: number;
}

interface DashboardHeaderProps {
  displayName?: string | null;
  filter: DashboardFilter;
  filterTabs: DashboardFilterTab[];
  onSelectFilter: (key: DashboardFilter) => void;
  query: string;
  onQueryChange: (value: string) => void;
  sortBy: DashboardSort;
  onSortChange: (value: DashboardSort) => void;
  onResetFilters?: () => void;
  selectionMode?: boolean;
  canSelectResumes?: boolean;
  onToggleSelectionMode?: () => void;
  isLoading: boolean;
}

export function formatDashboardGreeting(displayName?: string | null): {
  text: string;
  title: string;
} {
  const trimmed = displayName?.trim() ?? "";
  const description = "Your base drafts, tailored versions, and shared links.";
  return {
    text: description,
    title: trimmed ? `${trimmed} — ${description}` : description,
  };
}

export function DashboardHeader({
  displayName,
  filter,
  filterTabs,
  onSelectFilter,
  query,
  onQueryChange,
  sortBy,
  onSortChange,
  onResetFilters,
  selectionMode = false,
  canSelectResumes = false,
  onToggleSelectionMode,
  isLoading,
}: DashboardHeaderProps) {
  const prefersReducedMotion = useReducedMotion();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const greeting = formatDashboardGreeting(displayName);

  const filterNav = (
    <nav
      aria-label="Filter resumes"
      className="order-3 inline-flex min-h-13 max-w-full flex-nowrap items-center gap-1 overflow-x-auto justify-self-start rounded-2xl border border-border bg-surface p-1 shadow-[var(--shadow-surface)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:col-span-2 sm:h-12 sm:min-h-0 xl:order-2 xl:col-span-1 xl:justify-self-center dark:border-white/[0.08]"
    >
      {filterTabs.map((tab) => {
        const active = filter === tab.key;
        const isZero = tab.count === 0;
        const itemClassName = `relative isolate inline-flex min-h-11 sm:h-10 sm:min-h-0 shrink-0 items-center gap-1 min-[400px]:gap-1.5 whitespace-nowrap rounded-xl px-2 min-[400px]:px-3 text-xs min-[400px]:text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          active ? "text-accent dark:text-emerald-300" : "text-ink-muted hover:text-ink"
        }`;

        return (
          <button
            key={tab.key}
            type="button"
            aria-pressed={active}
            onClick={() => onSelectFilter(tab.key)}
            className={itemClassName}
          >
            {active && (
              <motion.span
                layoutId="dashboard-filter-pill"
                transition={prefersReducedMotion ? { duration: 0 } : SNAPPY_SPRING}
                className="absolute inset-0 -z-10 rounded-xl border border-accent/20 bg-accent-soft dark:border-emerald-400/25 dark:bg-emerald-500/20"
              />
            )}
            <span>{tab.label}</span>
            {tab.count === undefined ? (
              <span
                aria-hidden="true"
                className="inline-block h-4 w-5 animate-pulse rounded-full bg-border/60 dark:bg-white/[0.08]"
              />
            ) : (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums transition-opacity ${
                  isZero
                    ? "bg-canvas/50 text-ink-muted/65 opacity-70 dark:bg-white/[0.03] dark:text-ink-muted/50"
                    : "bg-canvas text-ink dark:bg-black/40 dark:text-ink"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  const searchAndSort = (
    <div className="order-2 flex w-full min-w-0 flex-wrap items-center gap-2.5 sm:flex-nowrap sm:gap-3 md:w-auto xl:order-3">
      <label className="relative min-w-0 flex-1 basis-full sm:basis-auto md:w-52 lg:w-52 xl:w-[196px] 2xl:w-[236px] md:flex-none">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
        />
        <span className="sr-only">Find a resume</span>
        <input
          ref={searchInputRef}
          type="search"
          disabled={isLoading}
          placeholder="Find a resume"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          className={`h-11 w-full rounded-xl border border-border bg-surface pl-9 ${
            query ? "pr-9" : "pr-3"
          } text-base text-ink placeholder:text-ink-muted/65 transition focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 disabled:cursor-wait disabled:opacity-65 sm:text-sm [&::-webkit-search-cancel-button]:appearance-none dark:border-white/[0.1] dark:bg-[#14141B] dark:focus-visible:border-emerald-400`}
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onQueryChange("");
              searchInputRef.current?.focus();
            }}
            className="absolute top-1/2 right-1.5 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted transition hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        )}
      </label>

      <label className="relative min-w-0 flex-1 sm:flex-none sm:shrink-0">
        <span className="sr-only">Sort resumes</span>
        <select
          aria-label="Sort resumes"
          disabled={isLoading}
          value={sortBy}
          onChange={(event) => onSortChange(event.target.value as DashboardSort)}
          className="h-11 w-full appearance-none rounded-xl border border-border bg-surface pr-8 pl-3 text-[13px] font-medium text-ink transition focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 disabled:cursor-wait disabled:opacity-65 sm:w-[166px] dark:border-white/[0.1] dark:bg-[#14141B] dark:focus-visible:border-emerald-400 dark:[color-scheme:dark]"
        >
          <option value="updated">Sort: Last edited</option>
          <option value="created">Sort: Date created</option>
          <option value="ats">Sort: Highest ATS</option>
          <option value="title">Sort: A–Z</option>
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
        />
      </label>

      {canSelectResumes && onToggleSelectionMode ? (
        <button
          type="button"
          onClick={onToggleSelectionMode}
          disabled={isLoading}
          aria-pressed={selectionMode}
          aria-label="Select resumes"
          title={selectionMode ? "Exit selection mode" : "Select multiple resumes"}
          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35 disabled:cursor-wait disabled:opacity-65 ${
            selectionMode
              ? "border-accent/45 bg-accent-soft text-accent dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-300"
              : "border-border bg-surface text-ink-muted hover:border-accent/45 hover:text-accent dark:border-white/[0.1] dark:bg-[#14141B] dark:hover:text-emerald-300"
          }`}
        >
          <CheckSquare aria-hidden="true" className="size-4" />
        </button>
      ) : null}

      {onResetFilters &&
      (filter !== "all" || sortBy !== "updated" || Boolean(query.trim())) ? (
        <button
          type="button"
          onClick={onResetFilters}
          title="Reset filters, sort, and search"
          className="inline-flex h-11 shrink-0 items-center rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink-muted transition hover:border-accent/45 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35 dark:border-white/[0.1] dark:bg-[#14141B] dark:hover:text-emerald-300"
        >
          Reset
        </button>
      ) : null}
    </div>
  );

  return (
    <div
      data-testid="dashboard-page-header"
      className="grid grid-cols-1 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-x-4 xl:grid-cols-[minmax(220px,1fr)_auto_auto] xl:gap-x-4 2xl:gap-x-6"
    >
      <div className="order-1 min-w-0">
        <h1 className="font-display text-[28px] leading-[1.15] font-semibold tracking-tight text-ink xl:text-[30px]">
          My Resumes
        </h1>
        <p className="mt-1 text-[13px] leading-snug text-ink-muted" title={greeting.title}>
          {greeting.text}
        </p>
      </div>

      {filterNav}
      {searchAndSort}
    </div>
  );
}

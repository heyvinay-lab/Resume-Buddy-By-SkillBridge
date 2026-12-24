"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  FileText,
  FolderGit2,
  GraduationCap,
  HeartHandshake,
  Languages,
  Link2,
  Trophy,
  User,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EDITORIAL_EASE, SNAPPY_SPRING } from "@/lib/motion";
import type { MasterBankItem } from "@/types/resume";
import {
  countPrimaryAndSocialLinks,
  countTechnicalSkills,
  PROFILE_GROUP_LABELS,
  PROFILE_SECTIONS,
  type ProfileDraft,
  type ProfileSectionGroup,
  type ProfileSectionId,
} from "./profile-sections";

const SECTION_ICONS: Record<ProfileSectionId, typeof User> = {
  personal: User,
  summary: FileText,
  links: Link2,
  education: GraduationCap,
  experience: Briefcase,
  project: FolderGit2,
  skill: Wrench,
  certification: Award,
  achievement: Trophy,
  languages: Languages,
  volunteer: HeartHandshake,
  publication: BookOpen,
};

interface SectionIndicator {
  kind: "check" | "count" | "warning" | "none";
  count?: number;
}

export function getSectionIndicator(
  sectionId: ProfileSectionId,
  draft: ProfileDraft,
  items: MasterBankItem[],
  validation: {
    emailError: string | null;
    phoneError?: string | null;
    portfolioError: string | null;
    githubError: string | null;
    linkedinError: string | null;
    socialLinkErrors: Record<string, string | null>;
    summaryError: string | null;
  }
): SectionIndicator {
  if (sectionId === "personal") {
    if (validation.emailError || validation.phoneError) return { kind: "warning" };
    return draft.full_name.trim().length > 0 ? { kind: "check" } : { kind: "none" };
  }
  if (sectionId === "summary") {
    if (validation.summaryError) return { kind: "warning" };
    return draft.summary.trim().length > 0 ? { kind: "check" } : { kind: "none" };
  }
  if (sectionId === "links") {
    const hasLinkErrors = Boolean(
      validation.portfolioError ||
        validation.githubError ||
        validation.linkedinError ||
        Object.values(validation.socialLinkErrors).some(Boolean)
    );
    if (hasLinkErrors) return { kind: "warning" };
    return { kind: "count", count: countPrimaryAndSocialLinks(draft) };
  }
  if (sectionId === "languages") {
    return {
      kind: "count",
      count: draft.languages.filter((l) => l.name.trim().length > 0).length,
    };
  }
  if (sectionId === "skill") {
    return { kind: "count", count: countTechnicalSkills(items) };
  }
  return {
    kind: "count",
    count: items.filter((item) => item.item_type === sectionId).length,
  };
}

interface ProfileSectionNavProps {
  activeSection: ProfileSectionId;
  onSelectSection: (sectionId: ProfileSectionId) => void;
  draft: ProfileDraft;
  items: MasterBankItem[];
  validation: {
    emailError: string | null;
    phoneError?: string | null;
    portfolioError: string | null;
    githubError: string | null;
    linkedinError: string | null;
    socialLinkErrors: Record<string, string | null>;
    summaryError: string | null;
  };
}

const GROUPS: ReadonlyArray<ProfileSectionGroup> = ["personal", "career", "additional"];

export function ProfileSectionNav({
  activeSection,
  onSelectSection,
  draft,
  items,
  validation,
}: ProfileSectionNavProps) {
  const prefersReducedMotion = useReducedMotion();
  const [sheetOpen, setSheetOpen] = useState(false);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSheetOpen(false);
        mobileTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sheetOpen]);

  const activeDef =
    PROFILE_SECTIONS.find((s) => s.id === activeSection) ?? PROFILE_SECTIONS[0];
  const ActiveIcon = SECTION_ICONS[activeDef.id];
  const activeIndicator = getSectionIndicator(activeDef.id, draft, items, validation);

  const renderSectionList = (mode: "sidebar" | "sheet") => (
    <div className="space-y-3">
      {GROUPS.map((group) => {
        const groupSections = PROFILE_SECTIONS.filter((s) => s.group === group);
        return (
          <div key={group}>
            <p className="px-3 pb-1 text-xs font-medium text-ink-muted">
              {PROFILE_GROUP_LABELS[group]}
            </p>
            <ul className="space-y-0.5">
              {groupSections.map((section) => {
                const Icon = SECTION_ICONS[section.id];
                const isActive = activeSection === section.id;
                const indicator = getSectionIndicator(section.id, draft, items, validation);

                return (
                  <li key={section.id}>
                    <button
                      type="button"
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => {
                        onSelectSection(section.id);
                        if (mode === "sheet") {
                          setSheetOpen(false);
                          mobileTriggerRef.current?.focus();
                        }
                      }}
                      className={`relative isolate grid min-h-11 md:min-h-9 w-full grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[10px] px-3 py-1.5 text-left text-[13.5px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        isActive
                          ? "font-semibold text-accent dark:text-emerald-300"
                          : "font-medium text-ink-muted hover:bg-canvas/75 hover:text-ink dark:hover:bg-white/[0.04]"
                      }`}
                    >
                      {isActive ? (
                        <motion.span
                          layoutId={mode === "sidebar" ? "profile-sidebar-active" : undefined}
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : SNAPPY_SPRING
                          }
                          className="absolute inset-0 -z-10 rounded-[10px] bg-accent-soft dark:bg-emerald-500/18"
                        />
                      ) : null}

                      <Icon
                        aria-hidden="true"
                        className={`size-[17px] shrink-0 ${
                          isActive ? "text-accent dark:text-emerald-300" : "text-ink-muted/80"
                        }`}
                      />
                      <span className="truncate leading-tight">{section.label}</span>

                      <span className="flex min-w-6 items-center justify-end">
                        {indicator.kind === "warning" ? (
                          <AlertTriangle
                            aria-label="Needs attention"
                            className="size-3.5 shrink-0 text-amber-600 dark:text-amber-300"
                          />
                        ) : indicator.kind === "check" ? (
                          <Check
                            aria-label="Completed"
                            className="size-3.5 shrink-0 text-accent dark:text-emerald-300"
                          />
                        ) : indicator.kind === "count" ? (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                              isActive
                                ? "bg-white/85 text-accent dark:bg-emerald-400/20 dark:text-emerald-200"
                                : indicator.count === 0
                                  ? "bg-transparent font-medium text-ink-muted/55"
                                  : "bg-canvas text-ink-muted dark:bg-white/[0.06] dark:text-ink-muted"
                            }`}
                          >
                            {indicator.count}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Mobile Compact Section Selector (< md) */}
      <div className="md:hidden">
        <button
          ref={mobileTriggerRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={sheetOpen}
          aria-controls="profile-mobile-section-sheet"
          onClick={() => setSheetOpen(true)}
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-left text-sm font-semibold text-ink shadow-2xs transition hover:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:border-white/[0.1]"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <ActiveIcon aria-hidden="true" className="size-4 shrink-0 text-accent dark:text-emerald-300" />
            <span className="truncate">{activeDef.label}</span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {activeIndicator.kind === "check" ? (
              <Check aria-hidden="true" className="size-4 text-accent dark:text-emerald-300" />
            ) : activeIndicator.kind === "warning" ? (
              <AlertTriangle aria-hidden="true" className="size-4 text-amber-600 dark:text-amber-300" />
            ) : activeIndicator.kind === "count" ? (
              <span className="rounded-full bg-canvas px-2 py-0.5 text-xs font-semibold tabular-nums text-ink-muted dark:bg-white/[0.08]">
                {activeIndicator.count}
              </span>
            ) : null}
            <ChevronDown aria-hidden="true" className="size-4 text-ink-muted" />
          </span>
        </button>

        <AnimatePresence>
          {sheetOpen ? (
            <div
              id="profile-mobile-section-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Choose profile section"
              className="fixed inset-0 z-50 flex items-end justify-center md:hidden"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
                onClick={() => {
                  setSheetOpen(false);
                  mobileTriggerRef.current?.focus();
                }}
                className="fixed inset-0 bg-black/45 backdrop-blur-xs"
              />
              <motion.div
                initial={prefersReducedMotion ? false : { y: "100%" }}
                animate={{ y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { y: "100%" }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 0.24, ease: EDITORIAL_EASE }
                }
                className="relative z-10 flex max-h-[82vh] w-full flex-col rounded-t-3xl border-t border-border bg-elevated px-4 pt-4 pb-6 shadow-2xl dark:border-white/[0.1]"
              >
                <div className="mb-3 flex items-center justify-between px-2">
                  <h2 className="font-display text-base font-semibold text-ink">
                    Profile Sections
                  </h2>
                  <button
                    type="button"
                    aria-label="Close section selector"
                    onClick={() => {
                      setSheetOpen(false);
                      mobileTriggerRef.current?.focus();
                    }}
                    className="inline-flex size-10 items-center justify-center rounded-xl text-ink-muted hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </div>
                <nav
                  aria-label="Career Profile sections mobile"
                  className="overflow-y-auto rb-thin-scroll pr-1"
                >
                  {renderSectionList("sheet")}
                </nav>
              </motion.div>
            </div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Desktop & Tablet Left Navigation (>= md): compact height avoids internal scrollbars while staying sticky */}
      <nav
        aria-label="Career Profile sections"
        className="hidden rounded-2xl border border-border/80 bg-surface/95 p-2.5 md:block md:sticky md:top-[84px] dark:border-white/[0.08] dark:bg-surface/85"
      >
        {renderSectionList("sidebar")}
      </nav>
    </>
  );
}

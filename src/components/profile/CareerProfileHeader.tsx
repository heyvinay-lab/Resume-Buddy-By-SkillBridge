"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Award,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  FileUp,
  FolderGit2,
  GraduationCap,
  HeartHandshake,
  Info,
  Languages,
  Link2,
  Loader2,
  Plus,
  RotateCcw,
  Trophy,
  WifiOff,
  Wrench,
} from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { SNAPPY_SPRING } from "@/lib/motion";
import type { ProfileSectionId } from "./profile-sections";
import type { CareerProfileSaveStatus } from "./useCareerProfile";

export interface AddEntryOption {
  sectionId: ProfileSectionId;
  label: string;
}

const ADD_ENTRY_OPTIONS: ReadonlyArray<AddEntryOption & { icon: typeof Briefcase }> = [
  { sectionId: "experience", label: "Work Experience", icon: Briefcase },
  { sectionId: "project", label: "Project", icon: FolderGit2 },
  { sectionId: "education", label: "Education", icon: GraduationCap },
  { sectionId: "skill", label: "Technical Skill", icon: Wrench },
  { sectionId: "certification", label: "Certification", icon: Award },
  { sectionId: "achievement", label: "Achievement", icon: Trophy },
  { sectionId: "languages", label: "Language", icon: Languages },
  { sectionId: "links", label: "Profile / Social Link", icon: Link2 },
  { sectionId: "volunteer", label: "Volunteering", icon: HeartHandshake },
  { sectionId: "publication", label: "Publication", icon: BookOpen },
];

interface CareerProfileHeaderProps {
  saveStatus: CareerProfileSaveStatus;
  saveError: string | null;
  localBackedUp?: boolean;
  hasValidationErrors: boolean;
  onSaveNow: () => void;
  onOpenImport: () => void;
  onQuickAddSection: (sectionId: ProfileSectionId) => void;
}

export function CareerProfileHeader({
  saveStatus,
  saveError,
  localBackedUp = false,
  hasValidationErrors,
  onSaveNow,
  onOpenImport,
  onQuickAddSection,
}: CareerProfileHeaderProps) {
  const prefersReducedMotion = useReducedMotion();
  const [infoOpen, setInfoOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);

  const infoTriggerRef = useRef<HTMLButtonElement>(null);
  const infoPopoverRef = useRef<HTMLDivElement>(null);
  const addTriggerRef = useRef<HTMLButtonElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const quickAddLockRef = useRef(false);

  useEffect(() => {
    if (!infoOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        infoPopoverRef.current?.contains(e.target as Node) ||
        infoTriggerRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setInfoOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setInfoOpen(false);
        infoTriggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [infoOpen]);

  useEffect(() => {
    if (!addMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        addMenuRef.current?.contains(e.target as Node) ||
        addTriggerRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setAddMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAddMenuOpen(false);
        addTriggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [addMenuOpen]);

  const handleSelectQuickAdd = (sectionId: ProfileSectionId) => {
    if (quickAddLockRef.current) return;
    quickAddLockRef.current = true;
    setAddMenuOpen(false);
    onQuickAddSection(sectionId);
    setTimeout(() => {
      quickAddLockRef.current = false;
    }, 220);
  };

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = addMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
    if (!items || items.length === 0) return;
    const currentIdx = Array.from(items).findIndex((el) => el === document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(currentIdx + 1) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(currentIdx - 1 + items.length) % items.length]?.focus();
    }
  };

  return (
    <div
      data-testid="career-profile-header"
      className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between md:gap-4"
    >
      {/* Left Group: Title + Info Popover + Concise Subtitle */}
      <div className="min-w-0">
        <div className="relative inline-flex items-center gap-1.5">
          <h1 className="font-display text-[26px] leading-[1.15] font-semibold tracking-tight text-ink xl:text-[28px]">
            Career Profile
          </h1>
          <button
            ref={infoTriggerRef}
            type="button"
            aria-label="How Career Profile works"
            aria-expanded={infoOpen}
            aria-controls="profile-isolation-popover"
            onClick={() => {
              setAddMenuOpen(false);
              setInfoOpen((prev) => !prev);
            }}
            className="inline-flex size-8 items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Info aria-hidden="true" className="size-4" />
          </button>

          <AnimatePresence>
            {infoOpen ? (
              <motion.div
                ref={infoPopoverRef}
                id="profile-isolation-popover"
                role="dialog"
                aria-label="Career Profile privacy and resume isolation"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                className="absolute top-full left-0 z-40 mt-2 w-[min(340px,calc(100vw-24px))] rounded-2xl border border-border bg-elevated p-4 text-xs leading-relaxed text-ink-muted shadow-lg dark:border-white/[0.12] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.85)]"
              >
                <p className="font-semibold text-ink">Reusable source of truth</p>
                <p className="mt-1">
                  Your Career Profile stores your original career information. Creating or editing a
                  tailored resume will not change this profile unless you explicitly choose to update
                  it.
                </p>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <p className="mt-1 text-sm leading-snug text-ink-muted">
          Manage your details once. Reuse them across your resumes.
        </p>
      </div>

      {/* Right Group: Save Status + Import Resume + Add Entry Menu */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5 md:shrink-0">
        <div aria-live="polite" className="flex items-center">
          {saveStatus === "saving" ? (
            <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-medium text-ink-muted sm:h-11 dark:border-white/[0.1]">
              <Loader2 aria-hidden="true" className="size-3.5 animate-spin text-accent" />
              <span>Saving…</span>
            </span>
          ) : saveStatus === "offline" ? (
            <button
              type="button"
              onClick={onSaveNow}
              title={saveError ?? "Offline — click to retry"}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-300/70 bg-amber-50/75 px-3 text-xs font-semibold text-amber-800 transition hover:bg-amber-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:h-11 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200"
            >
              <WifiOff aria-hidden="true" className="size-3.5" />
              <span>Offline — changes pending</span>
            </button>
          ) : saveStatus === "error" ? (
            <button
              type="button"
              onClick={onSaveNow}
              title={saveError ?? "Couldn't save"}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:h-11 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200"
            >
              <AlertCircle aria-hidden="true" className="size-3.5" />
              <span>Couldn&apos;t save — retry</span>
            </button>
          ) : saveStatus === "dirty" ? (
            <button
              type="button"
              onClick={onSaveNow}
              disabled={hasValidationErrors}
              aria-keyshortcuts="Control+S Meta+S"
              title={
                hasValidationErrors
                  ? "Fix validation errors before saving"
                  : localBackedUp
                    ? "Saved on this device — click to sync now (Ctrl+S)"
                    : "Save pending changes immediately (Ctrl+S)"
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink transition hover:border-accent/45 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-65 sm:h-11 dark:border-white/[0.1]"
            >
              <RotateCcw aria-hidden="true" className="size-3.5 text-amber-600 dark:text-amber-300" />
              <span>
                {hasValidationErrors
                  ? "Check fields"
                  : localBackedUp
                    ? "Unsaved changes · Saved on device"
                    : "Unsaved changes"}
              </span>
            </button>
          ) : (
            <span className="inline-flex h-8 items-center gap-1.5 text-xs font-medium text-ink-muted sm:h-11 sm:px-2">
              <Check aria-hidden="true" className="size-3.5 text-accent dark:text-emerald-300" />
              <span>All changes saved</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-[13px] font-semibold text-ink transition hover:border-accent/45 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:border-white/[0.1] dark:hover:border-emerald-400/40"
          >
            <FileUp aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
            <span className="truncate">Import Resume</span>
          </button>

          <div className="relative">
            <button
              ref={addTriggerRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={addMenuOpen}
              onClick={() => {
                setInfoOpen(false);
                setAddMenuOpen((prev) => !prev);
              }}
              className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-accent/35 bg-accent-soft/65 px-4 text-[13px] font-semibold text-accent transition hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 sm:w-auto dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
            >
              <Plus aria-hidden="true" className="size-4 shrink-0" />
              <span>Add Entry</span>
              <ChevronDown
                aria-hidden="true"
                className={`size-3.5 shrink-0 transition-transform duration-150 ${
                  addMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

          <AnimatePresence>
            {addMenuOpen ? (
              <motion.div
                ref={addMenuRef}
                role="menu"
                aria-label="Add career entry category"
                onKeyDown={handleMenuKeyDown}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
                transition={prefersReducedMotion ? { duration: 0 } : SNAPPY_SPRING}
                className="absolute right-0 z-40 mt-2 w-60 rounded-2xl border border-border bg-elevated p-1.5 shadow-xl dark:border-white/[0.12] dark:shadow-[0_18px_42px_-10px_rgba(0,0,0,0.85)]"
              >
                <p className="px-2.5 py-1.5 text-xs font-medium text-ink-muted">
                  Choose category
                </p>
                {ADD_ENTRY_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.sectionId}
                      type="button"
                      role="menuitem"
                      onClick={() => handleSelectQuickAdd(option.sectionId)}
                      className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium text-ink transition hover:bg-canvas hover:text-accent focus-visible:bg-canvas focus-visible:outline-none dark:hover:bg-white/[0.06] dark:hover:text-emerald-300"
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
                      <span>Add {option.label}</span>
                    </button>
                  );
                })}
              </motion.div>
            ) : null}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

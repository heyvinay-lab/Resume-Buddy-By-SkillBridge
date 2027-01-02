"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, RefreshCw } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { useToast } from "@/components/ui/ToastProvider";
import { CareerProfileHeader } from "./CareerProfileHeader";
import { ProfileSectionNav } from "./ProfileSectionNav";
import { ProfileSectionPagination } from "./ProfileSectionPagination";
import {
  resolveProfileSection,
  type ProfileSectionId,
} from "./profile-sections";
import { safeRandomUuid } from "@/lib/uuid";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { LanguagesSection } from "./sections/LanguagesSection";
import { LinksSection } from "./sections/LinksSection";
import { PersonalInfoSection } from "./sections/PersonalInfoSection";
import {
  createEmptyEntryDraft,
  RepeatableEntriesSection,
} from "./sections/RepeatableEntriesSection";
import { SkillsSection } from "./sections/SkillsSection";
import { SummarySection } from "./sections/SummarySection";
import { useCareerProfile } from "./useCareerProfile";

const ResumeImportModal = dynamic(
  () =>
    import("@/components/master-bank/ResumeImportModal").then(
      (mod) => mod.ResumeImportModal
    ),
  { ssr: false }
);

function ProfileWorkspaceSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading Career Profile">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div className="space-y-2">
          <div className="h-8 w-44 motion-safe:animate-pulse rounded-lg bg-border/60 dark:bg-white/[0.08]" />
          <div className="h-4 w-72 motion-safe:animate-pulse rounded-md bg-border/45 dark:bg-white/[0.06]" />
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-11 w-32 motion-safe:animate-pulse rounded-xl bg-border/45 dark:bg-white/[0.06]" />
          <div className="h-11 w-36 motion-safe:animate-pulse rounded-xl bg-border/55 dark:bg-white/[0.08]" />
          <div className="h-11 w-28 motion-safe:animate-pulse rounded-xl bg-border/65 dark:bg-white/[0.1]" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(220px,250px)_minmax(0,1fr)] xl:grid-cols-[minmax(230px,280px)_minmax(0,1fr)]">
        <div className="hidden space-y-2 rounded-2xl border border-border bg-surface p-3 md:block dark:border-white/[0.08]">
          {Array.from({ length: 10 }, (_, idx) => (
            <div
              key={idx}
              className="h-9 w-full motion-safe:animate-pulse rounded-xl bg-canvas dark:bg-white/[0.05]"
            />
          ))}
        </div>

        <div className="space-y-5 rounded-2xl border border-border bg-surface p-6 dark:border-white/[0.08]">
          <div className="space-y-2">
            <div className="h-6 w-48 motion-safe:animate-pulse rounded-md bg-border/60 dark:bg-white/[0.08]" />
            <div className="h-4 w-80 max-w-full motion-safe:animate-pulse rounded-md bg-border/40 dark:bg-white/[0.06]" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="h-3.5 w-24 motion-safe:animate-pulse rounded bg-border/45 dark:bg-white/[0.06]" />
                <div className="h-11 w-full motion-safe:animate-pulse rounded-[10px] bg-canvas dark:bg-white/[0.05]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function CareerProfileSession({
  uid,
  authLoading,
}: {
  uid: string | null;
  authLoading: boolean;
}) {
  const { showToast } = useToast();
  const prefersReducedMotion = useReducedMotion();

  const onErrorToast = useCallback(
    (msg: string) => showToast({ type: "error", message: msg }),
    [showToast]
  );
  const onSuccessToast = useCallback(
    (msg: string) => showToast({ type: "success", message: msg }),
    [showToast]
  );
  const onInfoToast = useCallback(
    (msg: string, action?: { actionLabel: string; onAction: () => void }) =>
      showToast({
        type: "info",
        message: msg,
        ...(action ? { actionLabel: action.actionLabel, onAction: action.onAction, durationMs: 6500 } : {}),
      }),
    [showToast]
  );

  const profileState = useCareerProfile({
    uid,
    authLoading,
    onErrorToast,
    onSuccessToast,
    onInfoToast,
  });

  const [activeSection, setActiveSection] = useState<ProfileSectionId>("personal");
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importModalMounted, setImportModalMounted] = useState(false);
  const [linksAddingOpen, setLinksAddingOpen] = useState(false);
  const [skillCreatingOpen, setSkillCreatingOpen] = useState(false);
  const [focusSignals, setFocusSignals] = useState<Partial<Record<ProfileSectionId, number>>>({});

  // Sync URL query/hash navigation safely in browser without causing SSR hydration mismatch
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      setActiveSection(resolveProfileSection(params.get("section") ?? window.location.hash));
    };
    const timer = window.setTimeout(handlePopState, 0);
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  const handleSelectSection = useCallback(
    (sectionId: ProfileSectionId, options?: { focusHeading?: boolean }) => {
      setActiveSection(sectionId);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("section", sectionId);
        url.hash = "";
        window.history.replaceState(null, "", url.toString());

        if (options?.focusHeading) {
          requestAnimationFrame(() => {
            window.setTimeout(() => {
              const heading = document.getElementById(`section-${sectionId}-heading`);
              if (heading) {
                heading.focus({ preventScroll: true });
                heading.scrollIntoView({
                  block: "nearest",
                  behavior: prefersReducedMotion ? "auto" : "smooth",
                });
              }
            }, 40);
          });
        }
      }
    },
    [prefersReducedMotion]
  );

  const {
    loading,
    loadError,
    reloadProfile,
    savedProfile,
    draft,
    updateDraft,
    validation,
    isDirty,
    items,
    pendingEntryDrafts,
    setPendingEntryDraft,
    saveStatus,
    saveError,
    localBackedUp,
    saveProfileNow,
    resetDraftToSaved,
    createEntry,
    updateEntry,
    duplicateEntry,
    deleteEntry,
    reorderSectionEntries,
    applyImportedResult,
  } = profileState;

  useKeyboardShortcuts({
    onSave: () => {
      if (!validation.hasErrors) {
        void saveProfileNow(true);
      }
    },
  });

  const handleQuickAddSection = useCallback(
    (sectionId: ProfileSectionId) => {
      handleSelectSection(sectionId);

      if (sectionId === "links") {
        setLinksAddingOpen(true);
      } else if (sectionId === "languages") {
        if (draft.languages.length < 12) {
          updateDraft((prev) => ({
            ...prev,
            languages: [
              ...prev.languages,
              { id: safeRandomUuid(), name: "", proficiency: "Professional" },
            ],
          }));
        }
      } else if (sectionId === "skill") {
        const hasCategories = items.some((i) => i.item_type === "skill");
        if (!hasCategories) {
          setSkillCreatingOpen(true);
        }
      } else if (
        sectionId === "education" ||
        sectionId === "experience" ||
        sectionId === "project" ||
        sectionId === "certification" ||
        sectionId === "achievement" ||
        sectionId === "volunteer" ||
        sectionId === "publication"
      ) {
        if (!pendingEntryDrafts[sectionId]) {
          setPendingEntryDraft(sectionId, createEmptyEntryDraft(null));
        }
      }

      setFocusSignals((prev) => ({
        ...prev,
        [sectionId]: (prev[sectionId] ?? 0) + 1,
      }));
    },
    [
      handleSelectSection,
      draft.languages.length,
      updateDraft,
      items,
      pendingEntryDrafts,
      setPendingEntryDraft,
    ]
  );

  const isSaving = saveStatus === "saving";

  const renderActiveSection = () => {
    switch (activeSection) {
      case "personal":
        return (
          <PersonalInfoSection
            draft={draft}
            onChange={updateDraft}
            emailError={validation.emailError}
            phoneError={validation.phoneError}
            isDirty={isDirty}
            isSaving={isSaving}
            onSaveNow={() => void saveProfileNow(true)}
            onReset={resetDraftToSaved}
          />
        );
      case "summary":
        return (
          <SummarySection
            draft={draft}
            onChange={updateDraft}
            summaryError={validation.summaryError}
            isDirty={isDirty}
            isSaving={isSaving}
            onSaveNow={() => void saveProfileNow(true)}
            onReset={resetDraftToSaved}
          />
        );
      case "links":
        return (
          <LinksSection
            draft={draft}
            onChange={updateDraft}
            portfolioError={validation.portfolioError}
            githubError={validation.githubError}
            linkedinError={validation.linkedinError}
            socialLinkErrors={validation.socialLinkErrors}
            isDirty={isDirty}
            isSaving={isSaving}
            hasAnyLinkErrors={Boolean(
              validation.portfolioError ||
                validation.githubError ||
                validation.linkedinError ||
                Object.values(validation.socialLinkErrors).some(Boolean)
            )}
            addingLink={linksAddingOpen}
            onAddingLinkChange={setLinksAddingOpen}
            focusAddSignal={focusSignals.links ?? 0}
            onSaveNow={() => void saveProfileNow(true)}
            onReset={resetDraftToSaved}
          />
        );
      case "languages":
        return (
          <LanguagesSection
            draft={draft}
            onChange={updateDraft}
            isDirty={isDirty}
            isSaving={isSaving}
            focusAddSignal={focusSignals.languages ?? 0}
            onSaveNow={() => void saveProfileNow(true)}
            onReset={resetDraftToSaved}
          />
        );
      case "skill":
        return (
          <SkillsSection
            items={items}
            creatingCategory={skillCreatingOpen}
            onCreatingCategoryChange={setSkillCreatingOpen}
            focusSkillSignal={focusSignals.skill ?? 0}
            onCreateCategory={createEntry}
            onUpdateCategory={updateEntry}
            onDeleteCategory={deleteEntry}
            onReorderCategories={(reordered) => reorderSectionEntries("skill", reordered)}
          />
        );
      case "education":
      case "experience":
      case "project":
      case "certification":
      case "achievement":
      case "volunteer":
      case "publication":
        return (
          <RepeatableEntriesSection
            itemType={activeSection}
            items={items}
            pendingDraft={pendingEntryDrafts[activeSection] ?? null}
            onPendingDraftChange={(next) => setPendingEntryDraft(activeSection, next)}
            focusFormSignal={focusSignals[activeSection] ?? 0}
            onCreateEntry={createEntry}
            onUpdateEntry={updateEntry}
            onDuplicateEntry={duplicateEntry}
            onDeleteEntry={deleteEntry}
            onReorderEntries={(reordered) => reorderSectionEntries(activeSection, reordered)}
          />
        );
    }
  };

  if (loading) {
    return <ProfileWorkspaceSkeleton />;
  }

  if (loadError && !savedProfile) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-2xs dark:border-white/[0.08]">
        <AlertCircle aria-hidden="true" className="mx-auto size-8 text-rose-600 dark:text-rose-300" />
        <h1 className="mt-3 font-display text-lg font-semibold text-ink">
          Couldn&apos;t load Career Profile
        </h1>
        <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">{loadError}</p>
        <button
          type="button"
          onClick={() => void reloadProfile()}
          className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink hover:bg-primary-hover"
        >
          <RefreshCw aria-hidden="true" className="size-3.5" />
          <span>Try again</span>
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-5">
        <CareerProfileHeader
          saveStatus={saveStatus}
          saveError={saveError}
          localBackedUp={localBackedUp}
          hasValidationErrors={validation.hasErrors}
          onSaveNow={() => void saveProfileNow(true)}
          onOpenImport={() => {
            setImportModalMounted(true);
            setImportModalOpen(true);
          }}
          onQuickAddSection={handleQuickAddSection}
        />

        <div
          data-testid="career-profile-workspace"
          className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(240px,268px)_minmax(0,1fr)] md:items-start md:gap-6 xl:grid-cols-[minmax(260px,276px)_minmax(0,1fr)]"
        >
          <ProfileSectionNav
            activeSection={activeSection}
            onSelectSection={(sectionId) => handleSelectSection(sectionId)}
            draft={draft}
            items={items}
            validation={validation}
          />

          <div className="min-w-0">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeSection}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              >
                {renderActiveSection()}
              </motion.div>
            </AnimatePresence>

            <ProfileSectionPagination
              activeSection={activeSection}
              onSelectSection={(sectionId) =>
                handleSelectSection(sectionId, { focusHeading: true })
              }
            />
          </div>
        </div>
      </div>

      {importModalMounted ? (
        <ResumeImportModal
          open={importModalOpen}
          existingProfile={savedProfile}
          existingItems={items}
          onClose={() => setImportModalOpen(false)}
          onSwitchToManual={() => handleQuickAddSection("experience")}
          onImported={applyImportedResult}
        />
      ) : null}
    </>
  );
}

export function CareerProfileWorkspace() {
  const { user, loading: authLoading } = useAuth();

  return (
    <AppShell title="Career Profile" subtitle="" hidePageHeader>
      <CareerProfileSession
        key={user?.uid ?? "signed-out"}
        uid={user?.uid ?? null}
        authLoading={authLoading}
      />
    </AppShell>
  );
}

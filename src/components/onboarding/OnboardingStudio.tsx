"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/components/auth/AuthProvider";
import { AuthGateView } from "@/components/auth/AuthGateView";
import { OnboardingHeader } from "@/components/onboarding/OnboardingHeader";
import {
  OnboardingPreviewBeat,
} from "@/components/onboarding/OnboardingPreviewBeat";
import {
  OnboardingSparkBeat,
  type SparkQuickStartPayload,
} from "@/components/onboarding/OnboardingSparkBeat";
import { OnboardingStoryBeat } from "@/components/onboarding/OnboardingStoryBeat";
import {
  emptyEntry,
  EXTRACTION_STAGES,
  toApiItem,
  toEditableEntry,
  toTitleCaseFirstName,
  type EditableCareerEntry,
  type OnboardingBeat,
} from "@/components/onboarding/onboarding-types";
import {
  countNonWhitespaceChars,
  MIN_PASTE_NON_WS_CHARS,
  type ResumeInputTab,
} from "@/components/resume/ResumeSourceInput";
import { AnimatedCheckIcon, BrandMark } from "@/components/ui/MotionPrimitives";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiClientError,
  dismissOnboarding,
  fetchMasterBank,
  ingestResume,
  submitOnboarding,
  type MasterBankItemInput,
} from "@/lib/api/client";
import { writeOnboardingDismissed } from "@/lib/auth/onboarding-status";
import { buildSignInHref } from "@/lib/auth/return-path";
import { EDITORIAL_TRANSITION } from "@/lib/motion";
import {
  buildBaseResumeContent,
  hasCompletedOnboarding,
} from "@/lib/resume/base-resume";
import { recordAutoSpacingPreference } from "@/lib/resume/spacing-preference";
import type {
  LanguageEntry,
  MasterBankItem,
  MasterBankItemType,
  Profile,
  ResumeTemplateId,
  SocialLinkEntry,
} from "@/types/resume";

export function OnboardingStudio({
  initialTemplate = "portfolio-v1",
}: {
  initialTemplate?: ResumeTemplateId;
}) {
  const router = useRouter();
  const { user, loading: authLoading, isConfigured } = useAuth();
  const { showToast } = useToast();

  const [beat, setBeat] = useState<OnboardingBeat>(1);
  const [highestUnlocked, setHighestUnlocked] = useState<OnboardingBeat>(1);
  const [initializing, setInitializing] = useState(true);
  const [skipping, setSkipping] = useState(false);

  // Beat 2 import state
  const [resumeMode, setResumeMode] = useState<ResumeInputTab>("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawResumeText, setRawResumeText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extractStage, setExtractStage] = useState(0);
  const [error422, setError422] = useState<string | null>(null);

  // Career profile + live preview state
  const [baseTemplateId, setBaseTemplateId] =
    useState<ResumeTemplateId>(initialTemplate);
  const [autofilledFromAccount, setAutofilledFromAccount] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [socialLinks, setSocialLinks] = useState<SocialLinkEntry[]>([]);
  const [summary, setSummary] = useState("");
  const [languages, setLanguages] = useState<LanguageEntry[]>([]);
  const [entries, setEntries] = useState<EditableCareerEntry[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [celebrating, setCelebrating] = useState(false);

  useEffect(() => {
    if (!authLoading && !user && isConfigured) {
      const target = `${window.location.pathname}${window.location.search}`;
      router.replace(buildSignInHref(target));
    }
  }, [authLoading, user, isConfigured, router]);

  useEffect(() => {
    if (authLoading || !user) return;
    const currentUser = user;
    let active = true;

    async function loadInitial() {
      try {
        const bank = await fetchMasterBank((msg) =>
          showToast({ type: "error", message: msg })
        );
        if (!active) return;

        const p = bank.profile;
        const resolvedName =
          p.full_name?.trim() || currentUser.displayName?.trim() || "";
        const resolvedEmail =
          p.email?.trim() || currentUser.email?.trim() || "";

        setAutofilledFromAccount(
          Boolean(currentUser.displayName || currentUser.email)
        );
        setFullName(resolvedName);
        setEmail(resolvedEmail);
        setPhone(p.phone ?? "");
        setLocation(p.location ?? "");
        setGithubUrl(p.github_url ?? "");
        setLinkedinUrl(p.linkedin_url ?? "");
        setPortfolioUrl(p.portfolio_url ?? "");
        setSocialLinks(p.social_links ?? []);
        setSummary(p.summary ?? "");
        setLanguages(p.languages ?? []);
        setEntries(bank.items.map((item) => toEditableEntry(item)));

        if (hasCompletedOnboarding(p, bank.items)) {
          setBeat(3);
          setHighestUnlocked(3);
        }
      } catch {
        if (!active) return;
        setFullName(currentUser.displayName ?? "");
        setEmail(currentUser.email ?? "");
      } finally {
        if (active) setInitializing(false);
      }
    }

    loadInitial();
    return () => {
      active = false;
    };
  }, [authLoading, user, showToast]);

  useEffect(() => {
    if (!extracting) return;
    const timer = window.setInterval(() => {
      setExtractStage((prev) =>
        Math.min(prev + 1, EXTRACTION_STAGES.length - 1)
      );
    }, 950);
    return () => window.clearInterval(timer);
  }, [extracting]);

  const goToBeat = (nextBeat: OnboardingBeat) => {
    setBeat(nextBeat);
    setHighestUnlocked((prev) => (nextBeat > prev ? nextBeat : prev));
  };

  const handleSkip = async () => {
    if (skipping) return;
    setSkipping(true);
    writeOnboardingDismissed(user?.uid, true);
    try {
      await dismissOnboarding();
    } catch {
      // Local storage persistence ensures no loop even if network fails
    }
    router.push("/dashboard");
  };

  const handleExtractResume = async () => {
    setError422(null);

    if (resumeMode === "file" && !selectedFile) {
      showToast({
        type: "error",
        message: "Select a .pdf or .docx resume file first.",
      });
      return;
    }

    if (
      resumeMode === "paste" &&
      countNonWhitespaceChars(rawResumeText) < MIN_PASTE_NON_WS_CHARS
    ) {
      showToast({
        type: "error",
        message: `Paste at least ${MIN_PASTE_NON_WS_CHARS} characters of resume text first.`,
      });
      return;
    }

    setExtractStage(0);
    setExtracting(true);
    try {
      const res = await ingestResume(
        resumeMode === "file" && selectedFile
          ? { file: selectedFile, autoSave: false }
          : { rawText: rawResumeText, autoSave: false }
      );

      const { profile: parsedProfile, items: parsedItems } = res.draft;

      setFullName(
        (prev) => parsedProfile.full_name?.trim() || prev || user?.displayName || ""
      );
      setEmail(
        (prev) => parsedProfile.email?.trim() || prev || user?.email || ""
      );
      setPhone(parsedProfile.phone?.trim() || "");
      setLocation(parsedProfile.location?.trim() || "");
      setGithubUrl(parsedProfile.github_url?.trim() || "");
      setLinkedinUrl(parsedProfile.linkedin_url?.trim() || "");
      setPortfolioUrl(parsedProfile.portfolio_url?.trim() || "");
      setSummary(parsedProfile.summary?.trim() || "");
      if (parsedProfile.languages && parsedProfile.languages.length > 0) {
        setLanguages(parsedProfile.languages);
      }
      if (parsedItems.length > 0) {
        setEntries(parsedItems.map((item) => toEditableEntry(item)));
      }

      setExtractStage(EXTRACTION_STAGES.length - 1);
      showToast({
        type: "success",
        message: `Organized ${parsedItems.length} career item(s) into your live A4 preview.`,
      });
      goToBeat(3);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 422) {
        setError422(err.message);
      } else {
        showToast({
          type: "error",
          message:
            err instanceof Error
              ? err.message
              : "Could not extract resume fields.",
        });
      }
    } finally {
      setExtracting(false);
    }
  };

  const handleCompleteSpark = (spark: SparkQuickStartPayload) => {
    setFullName(spark.fullName);
    const skillSummary =
      spark.skills.length > 0
        ? ` focused on ${spark.skills.slice(0, 6).join(", ")}`
        : "";
    const roleLabel = spark.headline || spark.titleOrDegree || "Professional";
    setSummary(
      `${roleLabel}${skillSummary}. Building reliable work and measurable outcomes across real projects.`
    );

    const sparkTag = "spark-seed";
    const nextSparkEntries: EditableCareerEntry[] = [];
    if (spark.organization || spark.titleOrDegree) {
      const base = emptyEntry(spark.entryKind);
      base.localId = `${sparkTag}-primary`;
      base.title = spark.titleOrDegree || spark.organization;
      base.subtitle = spark.titleOrDegree ? spark.organization : "";
      base.is_current = true;
      nextSparkEntries.push(base);
    }
    if (spark.skills.length > 0) {
      nextSparkEntries.push({
        ...emptyEntry("skill"),
        localId: `${sparkTag}-skills`,
        title: "Core Skills",
        tagsText: spark.skills.join(", "),
      });
    }

    setEntries((prev) => {
      const preserved = prev.filter((item) => !item.localId.startsWith(sparkTag));
      return preserved.length > 0 && nextSparkEntries.length === 0
        ? preserved
        : [...nextSparkEntries, ...preserved];
    });

    goToBeat(3);
  };

  const updateEntry = (
    localId: string,
    patch: Partial<EditableCareerEntry>
  ) => {
    setEntries((prev) =>
      prev.map((entry) =>
        entry.localId === localId ? { ...entry, ...patch } : entry
      )
    );
  };

  const removeEntry = (localId: string) => {
    setEntries((prev) => prev.filter((entry) => entry.localId !== localId));
  };

  const addEntry = (type: MasterBankItemType) => {
    setEntries((prev) => [...prev, emptyEntry(type)]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!fullName.trim()) {
      showToast({
        type: "error",
        message: "Full Name is required to build your Base Resume.",
      });
      return;
    }

    const validItems = entries
      .map((entry, idx) => toApiItem(entry, idx))
      .filter((item): item is MasterBankItemInput => item !== null);

    if (validItems.length === 0 && !summary.trim()) {
      showToast({
        type: "error",
        message:
          "Add a Professional Summary or at least one career entry before continuing.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const cleanedLanguages = languages
        .map((l) => ({
          name: l.name.trim(),
          proficiency: l.proficiency.trim() || "Professional",
        }))
        .filter((l) => l.name.length > 0);

      const res = await submitOnboarding(
        {
          profile: {
            full_name: fullName.trim(),
            email: email.trim() || null,
            phone: phone.trim() || null,
            location: location.trim() || null,
            github_url: githubUrl.trim() || null,
            linkedin_url: linkedinUrl.trim() || null,
            portfolio_url: portfolioUrl.trim() || null,
            ...(socialLinks.length > 0 ? { social_links: socialLinks } : {}),
            summary: summary.trim() || null,
            languages: cleanedLanguages,
          },
          items: validItems,
          template_id: baseTemplateId,
        },
        (msg) => showToast({ type: "error", message: msg })
      );

      if (res.base_resume?.id) {
        recordAutoSpacingPreference(res.base_resume.id);
      }

      writeOnboardingDismissed(user?.uid, false);
      setCelebrating(true);
      await new Promise((resolve) => window.setTimeout(resolve, 450));
      router.push("/dashboard");
    } catch {
      setSubmitting(false);
    }
  };

  const livePreviewContent = useMemo(() => {
    const nowIso = "2026-01-01T00:00:00.000Z";
    const previewProfile: Profile = {
      id: user?.uid ?? "preview",
      full_name: fullName.trim() || "Your Name",
      email: email.trim() || null,
      phone: phone.trim() || null,
      location: location.trim() || null,
      github_url: githubUrl.trim() || null,
      linkedin_url: linkedinUrl.trim() || null,
      portfolio_url: portfolioUrl.trim() || null,
      social_links: socialLinks,
      summary:
        summary.trim() ||
        "Add a concise professional summary or career highlight to anchor the top of your resume.",
      languages: languages.filter((l) => l.name.trim().length > 0),
      is_guest: false,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const previewItems: MasterBankItem[] = entries
      .map((entry, idx) => {
        const apiItem = toApiItem(entry, idx);
        if (!apiItem) return null;
        return {
          id: entry.localId,
          user_id: user?.uid ?? "preview",
          item_type: apiItem.item_type,
          title: apiItem.title,
          subtitle: apiItem.subtitle ?? null,
          location: apiItem.location ?? null,
          start_date: apiItem.start_date ?? null,
          end_date: apiItem.end_date ?? null,
          is_current: Boolean(apiItem.is_current),
          bullets: apiItem.bullets ?? [],
          tags: apiItem.tags ?? [],
          metadata: apiItem.metadata ?? {},
          sort_order: idx,
          created_at: nowIso,
          updated_at: nowIso,
        } satisfies MasterBankItem;
      })
      .filter((item): item is MasterBankItem => item !== null);

    return buildBaseResumeContent(previewProfile, previewItems);
  }, [
    user?.uid,
    fullName,
    email,
    phone,
    location,
    githubUrl,
    linkedinUrl,
    portfolioUrl,
    socialLinks,
    summary,
    languages,
    entries,
  ]);

  if (authLoading || (!user && isConfigured) || (Boolean(user) && initializing)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas text-ink">
        <BrandMark size={38} motion="loading" />
        <p className="text-xs font-medium text-ink-muted">
          {!authLoading && !user && isConfigured
            ? "Redirecting to sign in..."
            : "Preparing your onboarding studio..."}
        </p>
      </div>
    );
  }

  if (!user) {
    return <AuthGateView themeLayoutId="onboarding-gate-theme-pill" />;
  }

  const firstName = toTitleCaseFirstName(
    fullName || user.displayName || undefined
  );

  return (
    <div className="relative min-h-screen overflow-x-clip bg-canvas text-ink">
      <OnboardingHeader
        beat={beat}
        highestUnlocked={highestUnlocked}
        onSelectBeat={setBeat}
        onSkip={() => void handleSkip()}
        skipping={skipping}
      />

      <main id="main-content" className="px-4 py-6 sm:px-6 sm:py-8">
        <AnimatePresence mode="wait" initial={false}>
          {beat === 1 ? (
            <OnboardingStoryBeat
              firstName={firstName}
              avatarUrl={user.photoURL}
              onContinue={() => goToBeat(2)}
            />
          ) : beat === 2 ? (
            <OnboardingSparkBeat
              initialFullName={fullName}
              resumeMode={resumeMode}
              onResumeModeChange={setResumeMode}
              rawResumeText={rawResumeText}
              onRawResumeTextChange={setRawResumeText}
              selectedFile={selectedFile}
              onSelectFile={setSelectedFile}
              extracting={extracting}
              extractStage={extractStage}
              error422={error422}
              onClearError422={() => setError422(null)}
              onExtractResume={() => void handleExtractResume()}
              onCompleteSpark={handleCompleteSpark}
              onBack={() => setBeat(1)}
            />
          ) : (
            <OnboardingPreviewBeat
              baseTemplateId={baseTemplateId}
              onSelectTemplate={setBaseTemplateId}
              autofilledFromAccount={autofilledFromAccount}
              fullName={fullName}
              onFullNameChange={setFullName}
              email={email}
              onEmailChange={setEmail}
              phone={phone}
              onPhoneChange={setPhone}
              location={location}
              onLocationChange={setLocation}
              githubUrl={githubUrl}
              onGithubUrlChange={setGithubUrl}
              linkedinUrl={linkedinUrl}
              onLinkedinUrlChange={setLinkedinUrl}
              portfolioUrl={portfolioUrl}
              onPortfolioUrlChange={setPortfolioUrl}
              summary={summary}
              onSummaryChange={setSummary}
              entries={entries}
              onAddEntry={addEntry}
              onUpdateEntry={updateEntry}
              onRemoveEntry={removeEntry}
              languages={languages}
              onLanguagesChange={setLanguages}
              livePreviewContent={livePreviewContent}
              submitting={submitting}
              onBack={() => setBeat(2)}
              onSubmit={handleSubmit}
            />
          )}
        </AnimatePresence>
      </main>

      {/* Editorial 450ms completion confirmation overlay */}
      <AnimatePresence>
        {celebrating ? (
          <motion.div
            role="status"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={EDITORIAL_TRANSITION}
            className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/85 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={EDITORIAL_TRANSITION}
              className="flex flex-col items-center gap-3 rounded-3xl border border-accent/25 bg-surface px-8 py-7 text-center shadow-2xl dark:border-emerald-400/25"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-ink shadow-md shadow-primary/30">
                <AnimatedCheckIcon className="h-6 w-6" />
              </span>
              <h2 className="font-display text-lg font-bold text-ink">
                Your Resume Studio is ready
              </h2>
              <p className="text-xs text-ink-muted">
                Opening your workspace with your Base Resume…
              </p>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

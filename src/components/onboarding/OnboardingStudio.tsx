"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/components/auth/AuthProvider";
import { AuthGateView } from "@/components/auth/AuthGateView";
import { useOptionalQueryClient } from "@/components/providers/QueryProvider";
import { AIReviewDialog } from "@/components/onboarding/AIReviewDialog";
import { DraftRecoveryBanner } from "@/components/onboarding/DraftRecoveryBanner";
import { GuidedForm } from "@/components/onboarding/GuidedForm";
import { MethodSelection } from "@/components/onboarding/MethodSelection";
import { OnboardingFooter } from "@/components/onboarding/OnboardingFooter";
import { OnboardingHeader } from "@/components/onboarding/OnboardingHeader";
import { OnboardingPreviewBeat } from "@/components/onboarding/OnboardingPreviewBeat";
import { OnboardingFullscreenPreviewDialog } from "@/components/onboarding/OnboardingPreviewPanel";
import { OnboardingShell } from "@/components/onboarding/OnboardingShell";
import { OnboardingStoryBeat } from "@/components/onboarding/OnboardingStoryBeat";
import {
  EXTRACTION_STAGES,
  mergeExtractedOnboardingFields,
  toTitleCaseFirstName,
} from "@/components/onboarding/onboarding-types";
import {
  countNonWhitespaceChars,
  MIN_PASTE_NON_WS_CHARS,
} from "@/components/resume/ResumeSourceInput";
import { resolveActiveTemplateId } from "@/components/templates/registry";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { AnimatedCheckIcon } from "@/components/ui/MotionPrimitives";
import { useToast } from "@/components/ui/ToastProvider";
import {
  hasDraftUserProgress,
  useOnboardingDraft,
} from "@/features/onboarding/hooks/useOnboardingDraft";
import { useOnboardingProgress } from "@/features/onboarding/hooks/useOnboardingProgress";
import { useResumePreview } from "@/features/onboarding/hooks/useResumePreview";
import {
  createDraftUuid,
  type DraftProjectItem,
  type OnboardingAISuggestionMode,
  type OnboardingWritingObjective,
} from "@/features/onboarding/schemas/onboardingSchema";
import {
  careerProfileToDraftPatch,
  draftToMasterBankItems,
  draftToProfileUpdate,
  importedDataToDraftPatch,
} from "@/features/onboarding/services/onboardingMapper";
import { clearUserOnboardingDraft } from "@/features/onboarding/services/onboardingPersistence";
import { areTextsEffectivelyEqual } from "@/features/onboarding/services/textDiff";
import {
  ApiClientError,
  dismissOnboarding,
  fetchMasterBank,
  fetchOnboardingStatus,
  ingestResume,
  requestOnboardingAssist,
  submitOnboarding,
} from "@/lib/api/client";
import { writeOnboardingDismissed } from "@/lib/auth/onboarding-status";
import { buildSignInHref } from "@/lib/auth/return-path";
import { EDITORIAL_TRANSITION } from "@/lib/motion";
import { queryKeys } from "@/lib/query/query-keys";
import { recordAutoSpacingPreference } from "@/lib/resume/spacing-preference";
import type { MasterBankItem, ResumeTemplateId } from "@/types/resume";

export function OnboardingStudio({
  initialTemplate = "classic",
}: {
  initialTemplate?: ResumeTemplateId;
}) {
  const router = useRouter();
  const queryClient = useOptionalQueryClient();
  const { user, loading: authLoading, isConfigured } = useAuth();
  const { showToast } = useToast();

  const uid = user?.uid ?? null;
  const resolvedTemplate = resolveActiveTemplateId(initialTemplate);
  const {
    draft,
    dispatch,
    saveStatus,
    recoverableDraft,
    resumeSavedDraft,
    discardSavedDraft,
    pendingAiSuggestion,
    setPendingAiSuggestion,
    undoSnapshot,
    recordUndoSnapshot,
    undoLastAiAccept,
  } = useOnboardingDraft(uid);

  const {
    sections,
    currentSectionMeta,
    prevSection,
    nextSection,
    completedSectionIds,
    readiness,
  } = useOnboardingProgress(draft);

  const { previewContent, isPreviewPending } = useResumePreview(draft);

  const [initializing, setInitializing] = useState(true);
  const [hasUsableProfile, setHasUsableProfile] = useState(false);
  const [existingProfileCount, setExistingProfileCount] = useState(0);
  const [existingBankItems, setExistingBankItems] = useState<MasterBankItem[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [methodPickerOpen, setMethodPickerOpen] = useState(true);
  const [previewFullscreenOpen, setPreviewFullscreenOpen] = useState(false);

  // Import state preserved safely across method changes
  const [rawResumeText, setRawResumeText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractStage, setExtractStage] = useState(0);
  const [error422, setError422] = useState<string | null>(null);

  const [skipping, setSkipping] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [celebrating, setCelebrating] = useState(false);

  // Dedicated AI Review Dialog state
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const [aiDialogTargetLabel, setAiDialogTargetLabel] = useState("Writing");
  const [aiLoadingTarget, setAiLoadingTarget] = useState<string | null>(null);
  const [aiErrorMessage, setAiErrorMessage] = useState<string | null>(null);
  const [aiObjective, setAiObjective] =
    useState<OnboardingWritingObjective>("improve_clarity");
  const aiOriginButtonRef = useRef<HTMLElement | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const aiRequestSeqRef = useRef(0);
  const aiLastRequestRef = useRef<{
    mode: OnboardingAISuggestionMode;
    objective: OnboardingWritingObjective;
    targetKey: string;
    targetLabel: string;
    text: string;
    apply: (editedText: string, editedBullets?: string[]) => void;
  } | null>(null);

  const submitRequestIdRef = useRef<string | null>(null);
  useEffect(() => {
    submitRequestIdRef.current = null;
  }, [draft.revision]);

  useEffect(() => {
    if (!authLoading && !user && isConfigured) {
      const target = `${window.location.pathname}${window.location.search}`;
      router.replace(buildSignInHref(target));
    }
  }, [authLoading, user, isConfigured, router]);

  useEffect(() => {
    if (draft.templateId !== resolvedTemplate) {
      dispatch({ type: "PATCH_DRAFT", patch: { templateId: resolvedTemplate } });
    }
  }, [resolvedTemplate, draft.templateId, dispatch]);

  const userDisplayNameRef = useRef(user?.displayName ?? "");
  const userEmailRef = useRef(user?.email ?? "");
  useEffect(() => {
    userDisplayNameRef.current = user?.displayName ?? "";
    userEmailRef.current = user?.email ?? "";
  }, [user?.displayName, user?.email]);

  // Single deduplicated startup metadata check keyed strictly by uid
  useEffect(() => {
    if (authLoading || !uid) return;
    let active = true;

    dispatch({
      type: "PREFILL_FROM_AUTH",
      fullName: userDisplayNameRef.current.trim(),
      email: userEmailRef.current.trim(),
    });

    async function loadSummary() {
      try {
        const activeUid = uid as string;
        const summary = queryClient
          ? await queryClient.fetchQuery({
              queryKey: [...queryKeys.onboarding(activeUid), "summary"],
              queryFn: () =>
                fetchOnboardingStatus(undefined, undefined, {
                  summaryOnly: true,
                  uid: activeUid,
                }),
              staleTime: 60_000,
            })
          : await fetchOnboardingStatus(undefined, undefined, {
              summaryOnly: true,
              uid: activeUid,
            });

        if (!active) return;

        setHasUsableProfile(Boolean(summary.has_usable_profile));
        setExistingProfileCount(summary.item_count ?? summary.items.length ?? 0);

        const profileName =
          summary.profile.full_name?.trim() || userDisplayNameRef.current.trim();
        const profileEmail =
          summary.profile.email?.trim() || userEmailRef.current.trim();
        dispatch({
          type: "PREFILL_FROM_AUTH",
          fullName: profileName,
          email: profileEmail,
        });
      } catch {
        // Non-blocking fallback
      } finally {
        if (active) setInitializing(false);
      }
    }

    void loadSummary();
    return () => {
      active = false;
    };
  }, [authLoading, uid, queryClient, dispatch]);

  useEffect(() => {
    if (
      draft.currentStage !== "review" ||
      !hasUsableProfile ||
      existingBankItems.length > 0 ||
      !uid
    ) {
      return;
    }
    let active = true;
    void fetchMasterBank().then(
      (bank) => {
        if (active) setExistingBankItems(bank.items);
      },
      () => {}
    );
    return () => {
      active = false;
    };
  }, [draft.currentStage, hasUsableProfile, existingBankItems.length, uid]);

  useEffect(() => {
    if (!extracting) return;
    const timer = window.setInterval(() => {
      setExtractStage((prev) =>
        Math.min(prev + 1, EXTRACTION_STAGES.length - 1)
      );
    }, 950);
    return () => window.clearInterval(timer);
  }, [extracting]);

  const handleSkip = async () => {
    if (skipping) return;
    setSkipping(true);
    writeOnboardingDismissed(uid ?? undefined, true);
    try {
      await dismissOnboarding();
      if (queryClient && uid) {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.onboarding(uid),
        });
      }
    } catch {
      // Dismissal flag persisted locally too
    }
    router.push("/dashboard");
  };

  const handleSaveAndExit = () => {
    showToast({
      type: "success",
      message: "Your draft is saved safely on this device.",
    });
    router.push("/dashboard");
  };

  const handleUseCareerProfile = async () => {
    if (!uid || loadingProfile) return;
    setLoadingProfile(true);
    try {
      const bank = queryClient
        ? await queryClient.fetchQuery({
            queryKey: queryKeys.careerProfile(uid),
            queryFn: () =>
              fetchMasterBank((msg) => showToast({ type: "error", message: msg })),
            staleTime: 60_000,
          })
        : await fetchMasterBank((msg) => showToast({ type: "error", message: msg }));

      setExistingBankItems(bank.items);
      const patch = careerProfileToDraftPatch(bank.profile, bank.items, draft);
      dispatch({ type: "PATCH_DRAFT", patch });
      setMethodPickerOpen(false);
      showToast({
        type: "success",
        message: "Prefilled from your saved Career Profile.",
      });
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleExtractResume = async () => {
    setError422(null);
    const mode = draft.creationMethod === "paste" ? "paste" : "file";

    if (mode === "file" && !selectedFile) {
      showToast({ type: "error", message: "Select a .pdf or .docx resume file first." });
      return;
    }

    if (
      mode === "paste" &&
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
        mode === "file" && selectedFile
          ? { file: selectedFile, autoSave: false }
          : { rawText: rawResumeText, autoSave: false }
      );

      const currentInfo = draft.personalInformation;
      const mergedContact = mergeExtractedOnboardingFields(
        {
          phone: currentInfo.phone,
          location: currentInfo.location,
          githubUrl: currentInfo.github_url,
          linkedinUrl: currentInfo.linkedin_url,
          portfolioUrl: currentInfo.portfolio_url,
          summary: currentInfo.summary,
        },
        res.draft.profile
      );

      const patch = importedDataToDraftPatch(res.draft, draft);
      dispatch({
        type: "PATCH_DRAFT",
        patch: {
          ...patch,
          creationMethod: mode === "file" ? "upload" : "paste",
          personalInformation: {
            ...(patch.personalInformation ?? currentInfo),
            phone: mergedContact.phone,
            location: mergedContact.location,
            github_url: mergedContact.githubUrl,
            linkedin_url: mergedContact.linkedinUrl,
            portfolio_url: mergedContact.portfolioUrl,
            summary: mergedContact.summary,
          },
        },
      });

      setExtractStage(EXTRACTION_STAGES.length - 1);
      setMethodPickerOpen(false);
      showToast({
        type: "success",
        message: `Organized ${res.draft.items.length} item(s) into the guided builder.`,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 422) {
        setError422(err.message);
      } else {
        showToast({
          type: "error",
          message:
            err instanceof Error ? err.message : "Could not read that resume input.",
        });
      }
    } finally {
      setExtracting(false);
    }
  };

  const restoreFocusToOrigin = () => {
    const el = aiOriginButtonRef.current;
    if (el && typeof el.focus === "function") {
      window.requestAnimationFrame(() => el.focus());
    }
  };

  const closeAiDialog = () => {
    aiAbortRef.current?.abort();
    setAiDialogOpen(false);
    setAiLoadingTarget(null);
    setAiErrorMessage(null);
    setPendingAiSuggestion(null);
    restoreFocusToOrigin();
  };

  const cancelAiLoading = () => {
    aiAbortRef.current?.abort();
    aiRequestSeqRef.current++;
    setAiLoadingTarget(null);
  };

  const triggerAiAssist = useCallback(
    async (opts: {
      mode: OnboardingAISuggestionMode;
      objective?: OnboardingWritingObjective;
      targetKey: string;
      targetLabel: string;
      text: string;
      extraSkills?: string[];
      originButton?: HTMLElement | null;
      apply: (editedText: string, editedBullets?: string[]) => void;
    }) => {
      if (opts.originButton) {
        aiOriginButtonRef.current = opts.originButton;
      }
      const resolvedObjective = opts.objective ?? aiObjective;
      aiAbortRef.current?.abort();
      const controller = new AbortController();
      aiAbortRef.current = controller;
      const requestSeq = ++aiRequestSeqRef.current;

      aiLastRequestRef.current = {
        ...opts,
        objective: resolvedObjective,
      };
      setAiDialogTargetLabel(opts.targetLabel);
      setAiErrorMessage(null);
      setPendingAiSuggestion(null);
      setAiDialogOpen(true);
      setAiLoadingTarget(opts.targetKey);

      try {
        const mergedSkills = Array.from(
          new Set([
            ...(opts.extraSkills ?? []).filter(Boolean),
            ...draft.skills.map((s) => s.name),
          ])
        ).slice(0, 12);

        const res = await requestOnboardingAssist(
          {
            mode: opts.mode,
            objective: resolvedObjective,
            text: opts.text,
            target_role: draft.targetRole.trim(),
            career_stage: draft.careerStage,
            skills: mergedSkills,
            redaction_context: {
              full_name: draft.personalInformation.full_name || null,
              email: draft.personalInformation.email || null,
              phone: draft.personalInformation.phone || null,
              location: draft.personalInformation.location || null,
              linkedin_url: draft.personalInformation.linkedin_url || null,
              github_url: draft.personalInformation.github_url || null,
              portfolio_url: draft.personalInformation.portfolio_url || null,
              social_links: draft.personalInformation.social_links
                .filter((s) => Boolean(s.url?.trim()))
                .slice(0, 12)
                .map((s) => ({ url: s.url })),
            },
          },
          undefined,
          controller.signal
        );

        if (requestSeq !== aiRequestSeqRef.current) return;

        const orig = res.original_text || opts.text;
        const cand =
          opts.mode === "project_bullets"
            ? (res.suggested_bullets ?? []).join("\n")
            : res.suggested_text ?? "";
        const unchanged =
          Boolean(res.unchanged) ||
          (orig.trim().length > 0 && areTextsEffectivelyEqual(orig, cand));

        setPendingAiSuggestion({
          requestId: createDraftUuid(),
          mode: opts.mode,
          objective: resolvedObjective,
          targetKey: opts.targetKey,
          targetLabel: opts.targetLabel,
          originalText: orig,
          suggestedText: res.suggested_text,
          suggestedBullets: res.suggested_bullets,
          rationale: unchanged
            ? "Your wording is already clear. No changes suggested."
            : res.rationale,
          unchanged,
        });
      } catch (err) {
        if (controller.signal.aborted || requestSeq !== aiRequestSeqRef.current) {
          return;
        }
        setAiErrorMessage(
          err instanceof Error
            ? err.message
            : "AI writing helper is unavailable right now. You can continue writing directly."
        );
      } finally {
        if (requestSeq === aiRequestSeqRef.current) {
          setAiLoadingTarget(null);
        }
      }
    },
    [
      aiObjective,
      draft.targetRole,
      draft.careerStage,
      draft.skills,
      draft.personalInformation,
      setPendingAiSuggestion,
    ]
  );

  const handleRequestAiProjectBullets = (
    proj: DraftProjectItem,
    originButton?: HTMLElement | null
  ) => {
    const cleanedResult =
      proj.resultPrompt && !/^not measured yet$/i.test(proj.resultPrompt.trim())
        ? proj.resultPrompt.trim()
        : "";
    const userText = [
      proj.builtPrompt.trim(),
      proj.contributionPrompt.trim(),
      cleanedResult,
      ...proj.bullets.map((b) => b.trim()),
    ]
      .filter(Boolean)
      .join(". ");
    const techTags = proj.techStack
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    void triggerAiAssist({
      mode: "project_bullets",
      targetKey: `project:${proj.id}`,
      targetLabel: proj.title || "Project bullets",
      text: userText || proj.title.trim(),
      extraSkills: techTags,
      originButton,
      apply: (_text, editedBullets) => {
        dispatch({
          type: "UPSERT_PROJECT",
          item: {
            ...proj,
            bullets:
              editedBullets && editedBullets.length > 0 ? editedBullets : proj.bullets,
          },
        });
      },
    });
  };

  const handleAcceptAiSuggestion = (
    editedText: string,
    editedBullets?: string[]
  ) => {
    const last = aiLastRequestRef.current;
    if (!last) return;
    recordUndoSnapshot(last.targetLabel, last.targetKey);
    last.apply(editedText, editedBullets);
    setPendingAiSuggestion(null);
    setAiDialogOpen(false);
    showToast({
      type: "success",
      message: `Applied AI update to ${last.targetLabel}.`,
    });
    restoreFocusToOrigin();
  };

  const handleRegenerateAiSuggestion = (nextObjective?: OnboardingWritingObjective) => {
    if (!aiLastRequestRef.current) return;
    void triggerAiAssist({
      ...aiLastRequestRef.current,
      objective: nextObjective ?? aiObjective,
    });
  };

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (submitting || !readiness.canSubmit) {
      if (!readiness.canSubmit && readiness.blockingReasons[0]) {
        showToast({ type: "error", message: readiness.blockingReasons[0] });
      }
      return;
    }

    const requestId = submitRequestIdRef.current ?? createDraftUuid();
    submitRequestIdRef.current = requestId;

    setSubmitting(true);
    try {
      const profileUpdate = draftToProfileUpdate(draft);
      const items = draftToMasterBankItems(draft);

      const res = await submitOnboarding(
        {
          request_id: requestId,
          save_to_profile: draft.syncToCareerProfile,
          resume_title: draft.resumeTitle.trim() || undefined,
          profile: profileUpdate,
          items,
          template_id: resolvedTemplate,
        },
        (msg) => showToast({ type: "error", message: msg })
      );

      if (res.base_resume?.id) {
        recordAutoSpacingPreference(res.base_resume.id);
      }

      if (uid) {
        await clearUserOnboardingDraft(uid);
        if (queryClient) {
          void queryClient.invalidateQueries({ queryKey: queryKeys.resumes(uid) });
          void queryClient.invalidateQueries({ queryKey: queryKeys.careerProfile(uid) });
          void queryClient.invalidateQueries({ queryKey: queryKeys.onboarding(uid) });
        }
      }

      writeOnboardingDismissed(uid ?? undefined, false);
      setCelebrating(true);
      await new Promise((resolve) => window.setTimeout(resolve, 420));
      router.push(res.base_resume?.id ? `/resumes/${res.base_resume.id}` : "/dashboard");
    } catch {
      setSubmitting(false);
    }
  };

  if (authLoading || (!user && isConfigured) || (Boolean(user) && initializing)) {
    return (
      <BrandLoader
        variant="screen"
        size={38}
        label={
          !authLoading && !user && isConfigured
            ? "Redirecting to sign in..."
            : "Preparing your onboarding studio..."
        }
      />
    );
  }

  if (!user) {
    return <AuthGateView themeLayoutId="onboarding-gate-theme-pill" />;
  }

  const firstName = toTitleCaseFirstName(
    draft.personalInformation.full_name || user.displayName || undefined
  );
  const autofilledFromAccount = Boolean(user.displayName || user.email);
  const hasMeaningfulDraft = hasDraftUserProgress(draft);
  const isGuidedView = draft.currentStage === "details" && !methodPickerOpen;

  const canExtract =
    draft.creationMethod === "upload"
      ? Boolean(selectedFile)
      : countNonWhitespaceChars(rawResumeText) >= MIN_PASTE_NON_WS_CHARS;

  let footerNode: React.ReactNode = null;
  if (draft.currentStage === "details" && methodPickerOpen) {
    if (draft.creationMethod === "upload" || draft.creationMethod === "paste") {
      footerNode = (
        <OnboardingFooter
          backLabel="Change method"
          backDisabled={extracting}
          onBack={() => {
            setError422(null);
            dispatch({ type: "SET_METHOD", method: null });
          }}
          primaryLabel={
            draft.creationMethod === "upload"
              ? "Import & Review"
              : "Extract & Review"
          }
          onPrimaryClick={() => void handleExtractResume()}
          primaryDisabled={!canExtract}
          primaryBusy={extracting}
          primaryBusyLabel={EXTRACTION_STAGES[extractStage]}
        />
      );
    } else {
      footerNode = (
        <OnboardingFooter
          backLabel="Back"
          onBack={() => dispatch({ type: "SET_STAGE", stage: "welcome" })}
        />
      );
    }
  } else if (isGuidedView) {
    const isOptionalSection = draft.currentSection !== "about";
    footerNode = (
      <OnboardingFooter
        backLabel={prevSection ? prevSection.shortLabel : "Change method"}
        onBack={() => {
          if (prevSection) {
            dispatch({ type: "SET_SECTION", section: prevSection.id });
          } else {
            dispatch({ type: "SET_METHOD", method: null });
            setMethodPickerOpen(true);
          }
        }}
        mobileSticky
        mobileCenterAction={{
          label: "Preview",
          onClick: () => setPreviewFullscreenOpen(true),
        }}
        skipLabel={isOptionalSection ? "Skip section" : undefined}
        onSkipSection={
          isOptionalSection
            ? () => {
                if (nextSection) {
                  dispatch({ type: "SET_SECTION", section: nextSection.id });
                } else {
                  dispatch({ type: "SET_STAGE", stage: "review" });
                }
              }
            : undefined
        }
        primaryLabel={nextSection ? `Next: ${nextSection.shortLabel}` : "Review resume"}
        onPrimaryClick={() => {
          if (nextSection) {
            dispatch({ type: "SET_SECTION", section: nextSection.id });
          } else {
            dispatch({ type: "SET_STAGE", stage: "review" });
          }
        }}
      />
    );
  } else if (draft.currentStage === "review") {
    footerNode = (
      <OnboardingFooter
        backLabel="Back to details"
        backDisabled={submitting}
        onBack={() => {
          setMethodPickerOpen(false);
          dispatch({ type: "SET_STAGE", stage: "details" });
        }}
        mobileSticky
        primaryLabel="Create my resume"
        primaryType="button"
        onPrimaryClick={() => void handleSubmit()}
        primaryDisabled={!readiness.canSubmit}
        primaryBusy={submitting}
        primaryBusyLabel="Creating resume…"
      />
    );
  }

  return (
    <>
      <OnboardingShell
        header={
          <OnboardingHeader
            stage={draft.currentStage}
            highestStageReached={draft.highestStageReached}
            navMode={isGuidedView ? "sections" : "stages"}
            sections={sections}
            currentSection={draft.currentSection}
            completedSectionIds={completedSectionIds}
            hasMeaningfulDraft={hasMeaningfulDraft}
            onSelectStage={(stage) => {
              dispatch({ type: "SET_STAGE", stage });
            }}
            onSelectSection={(section) => {
              setMethodPickerOpen(false);
              dispatch({
                type: "PATCH_DRAFT",
                patch: {
                  creationMethod: draft.creationMethod ?? "manual",
                  currentStage: "details",
                  currentSection: section,
                },
              });
            }}
            onSkip={() => void handleSkip()}
            onSaveAndExit={handleSaveAndExit}
            skipping={skipping}
            saveStatus={saveStatus}
          />
        }
        footer={footerNode}
      >
        {recoverableDraft ? (
          <div className="mb-4 shrink-0">
            <DraftRecoveryBanner
              savedDraft={recoverableDraft}
              onResume={() => {
                resumeSavedDraft();
                if (
                  recoverableDraft.creationMethod === "manual" ||
                  recoverableDraft.creationMethod === "profile"
                ) {
                  setMethodPickerOpen(false);
                }
              }}
              onDiscard={() => {
                dispatch({ type: "SET_METHOD", method: null });
                setMethodPickerOpen(true);
                void discardSavedDraft();
              }}
            />
          </div>
        ) : null}

        <AnimatePresence mode="wait" initial={false}>
          {draft.currentStage === "welcome" ? (
            <OnboardingStoryBeat
              firstName={firstName}
              avatarUrl={user.photoURL}
              onContinue={() => {
                dispatch({ type: "SET_METHOD", method: null });
                setMethodPickerOpen(true);
                dispatch({ type: "SET_STAGE", stage: "details" });
              }}
            />
          ) : draft.currentStage === "details" && methodPickerOpen ? (
            <MethodSelection
              hasUsableProfile={hasUsableProfile}
              existingProfileCount={existingProfileCount}
              selectedMethod={draft.creationMethod}
              loadingProfile={loadingProfile}
              onChooseManual={() => {
                dispatch({ type: "SET_METHOD", method: "manual" });
                setMethodPickerOpen(false);
              }}
              onChooseUpload={() => {
                setError422(null);
                dispatch({ type: "SET_METHOD", method: "upload" });
              }}
              onChoosePaste={() => {
                setError422(null);
                dispatch({ type: "SET_METHOD", method: "paste" });
              }}
              onUseCareerProfile={() => void handleUseCareerProfile()}
              rawResumeText={rawResumeText}
              onRawResumeTextChange={setRawResumeText}
              selectedFile={selectedFile}
              onSelectFile={setSelectedFile}
              extracting={extracting}
              extractStage={extractStage}
              error422={error422}
              onClearError422={() => setError422(null)}
            />
          ) : draft.currentStage === "details" ? (
            <GuidedForm
              draft={draft}
              autofilledFromAccount={autofilledFromAccount}
              currentSectionMeta={currentSectionMeta}
              previewContent={previewContent}
              isPreviewPending={isPreviewPending}
              onRequestFullscreen={() => setPreviewFullscreenOpen(true)}
              onPatchDraft={(patch) => dispatch({ type: "PATCH_DRAFT", patch })}
              onPatchPersonal={(patch) => dispatch({ type: "PATCH_PERSONAL", patch })}
              onUpsertEducation={(item) => dispatch({ type: "UPSERT_EDUCATION", item })}
              onRemoveEducation={(id) => dispatch({ type: "REMOVE_EDUCATION", id })}
              onAddSkill={(skill) => dispatch({ type: "ADD_SKILL", skill })}
              onUpdateSkillCategory={(id, category) =>
                dispatch({ type: "UPDATE_SKILL_CATEGORY", id, category })
              }
              onRemoveSkill={(id) => dispatch({ type: "REMOVE_SKILL", id })}
              onToggleTrack={(track) => dispatch({ type: "TOGGLE_EXPERIENCE_TRACK", track })}
              onPatchBeginnerAssistance={(patch) =>
                dispatch({
                  type: "PATCH_DRAFT",
                  patch: {
                    beginnerAssistance: { ...draft.beginnerAssistance, ...patch },
                  },
                })
              }
              onUpsertProject={(item) => dispatch({ type: "UPSERT_PROJECT", item })}
              onRemoveProject={(id) => dispatch({ type: "REMOVE_PROJECT", id })}
              onUpsertExperience={(item) => dispatch({ type: "UPSERT_EXPERIENCE", item })}
              onRemoveExperience={(id) => dispatch({ type: "REMOVE_EXPERIENCE", id })}
              onUpsertAdditional={(item) => dispatch({ type: "UPSERT_ADDITIONAL", item })}
              onRemoveAdditional={(id) => dispatch({ type: "REMOVE_ADDITIONAL", id })}
              onRequestAiProjectBullets={handleRequestAiProjectBullets}
              onRequestAiImproveText={({
                targetKey,
                targetLabel,
                text,
                originButton,
                onApply,
              }) =>
                void triggerAiAssist({
                  mode: "improve_writing",
                  targetKey,
                  targetLabel,
                  text,
                  originButton,
                  apply: (editedText) => onApply(editedText),
                })
              }
              onRequestAiSummary={(mode, originButton) =>
                void triggerAiAssist({
                  mode,
                  targetKey: "summary",
                  targetLabel: "Professional summary",
                  text: draft.personalInformation.summary,
                  originButton,
                  apply: (editedText) =>
                    dispatch({
                      type: "PATCH_PERSONAL",
                      patch: { summary: editedText },
                    }),
                })
              }
              aiLoadingTarget={aiLoadingTarget}
              undoSnapshot={undoSnapshot}
              onUndoLastAi={undoLastAiAccept}
            />
          ) : (
            <OnboardingPreviewBeat
              draft={draft}
              readiness={readiness}
              previewContent={previewContent}
              existingBankItems={existingBankItems}
              onRequestFullscreen={() => setPreviewFullscreenOpen(true)}
              onPatchDraft={(patch) => dispatch({ type: "PATCH_DRAFT", patch })}
              onJumpToSection={(section) => {
                dispatch({ type: "SET_SECTION", section });
                setMethodPickerOpen(false);
                dispatch({
                  type: "PATCH_DRAFT",
                  patch: { creationMethod: "manual", currentStage: "details" },
                });
              }}
              onSubmit={handleSubmit}
            />
          )}
        </AnimatePresence>
      </OnboardingShell>

      <AIReviewDialog
        open={aiDialogOpen}
        targetLabel={aiDialogTargetLabel}
        suggestion={pendingAiSuggestion}
        loading={Boolean(aiLoadingTarget)}
        errorMessage={aiErrorMessage}
        objective={aiObjective}
        onObjectiveChange={setAiObjective}
        onAccept={handleAcceptAiSuggestion}
        onRegenerate={handleRegenerateAiSuggestion}
        onCancelLoading={cancelAiLoading}
        onClose={closeAiDialog}
      />

      <OnboardingFullscreenPreviewDialog
        open={previewFullscreenOpen}
        templateId={draft.templateId}
        previewContent={previewContent}
        onClose={() => setPreviewFullscreenOpen(false)}
      />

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
              className="flex flex-col items-center gap-3 rounded-3xl border border-accent/25 bg-surface px-8 py-7 text-center shadow-2xl dark:border-emerald-400/25 dark:bg-elevated"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-ink shadow-md shadow-primary/30">
                <AnimatedCheckIcon className="h-6 w-6" />
              </span>
              <h2 className="font-display text-lg font-bold text-ink">
                Your resume is ready
              </h2>
              <p className="text-xs text-ink-muted">
                Opening the resume studio…
              </p>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

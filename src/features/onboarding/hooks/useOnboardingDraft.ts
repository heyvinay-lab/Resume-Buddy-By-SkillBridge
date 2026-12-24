"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { normalizeSkillCanonical, type SkillCategoryId } from "../data/skills";
import type { GuidedSectionId } from "../data/sectionRules";
import {
  createDraftUuid,
  createEmptyOnboardingDraft,
  type CreationMethod,
  type DraftAdditionalItem,
  type DraftEducationItem,
  type DraftExperienceItem,
  type DraftProjectItem,
  type DraftSkillItem,
  type ExperienceTrackOption,
  type OnboardingAISuggestionReviewItem,
  type OnboardingDraftState,
  type OnboardingStage,
} from "../schemas/onboardingSchema";
import {
  clearUserOnboardingDraft,
  readOnboardingDraft,
  writeOnboardingDraftDetailed,
} from "../services/onboardingPersistence";

export type LocalSaveStatus =
  | "idle"
  | "saving"
  | "saved"
  | "offline-saved"
  | "error";

export interface UndoAiSnapshot {
  label: string;
  targetKey: string;
  previousDraft: OnboardingDraftState;
}

type DraftAction =
  | { type: "RESET"; uid: string }
  | { type: "HYDRATE_DRAFT"; draft: OnboardingDraftState }
  | { type: "PATCH_DRAFT"; patch: Partial<OnboardingDraftState> }
  | {
      type: "PATCH_PERSONAL";
      patch: Partial<OnboardingDraftState["personalInformation"]>;
    }
  | { type: "SET_STAGE"; stage: OnboardingStage }
  | { type: "SET_SECTION"; section: GuidedSectionId }
  | { type: "SET_METHOD"; method: CreationMethod }
  | { type: "PREFILL_FROM_AUTH"; fullName: string; email: string }
  | {
      type: "UPSERT_EDUCATION";
      item: DraftEducationItem;
    }
  | { type: "REMOVE_EDUCATION"; id: string }
  | { type: "ADD_SKILL"; skill: DraftSkillItem }
  | { type: "UPDATE_SKILL_CATEGORY"; id: string; category: SkillCategoryId }
  | { type: "REMOVE_SKILL"; id: string }
  | { type: "UPSERT_PROJECT"; item: DraftProjectItem }
  | { type: "REMOVE_PROJECT"; id: string }
  | { type: "UPSERT_EXPERIENCE"; item: DraftExperienceItem }
  | { type: "REMOVE_EXPERIENCE"; id: string }
  | { type: "UPSERT_ADDITIONAL"; item: DraftAdditionalItem }
  | { type: "REMOVE_ADDITIONAL"; id: string }
  | { type: "TOGGLE_EXPERIENCE_TRACK"; track: ExperienceTrackOption };

const STAGE_ORDER: Record<OnboardingStage, number> = {
  welcome: 1,
  details: 2,
  review: 3,
};

function draftReducer(
  state: OnboardingDraftState,
  action: DraftAction
): OnboardingDraftState {
  const bump = (next: OnboardingDraftState): OnboardingDraftState => ({
    ...next,
    revision: next.revision + 1,
    updatedAt: new Date().toISOString(),
  });

  switch (action.type) {
    case "RESET":
      return createEmptyOnboardingDraft(action.uid);

    case "HYDRATE_DRAFT":
      return {
        ...action.draft,
        uid: state.uid,
      };

    case "PATCH_DRAFT": {
      const nextStage = action.patch.currentStage ?? state.currentStage;
      const highest =
        STAGE_ORDER[nextStage] > STAGE_ORDER[state.highestStageReached]
          ? nextStage
          : action.patch.highestStageReached ?? state.highestStageReached;
      return bump({
        ...state,
        ...action.patch,
        highestStageReached: highest,
      });
    }

    case "PATCH_PERSONAL":
      return bump({
        ...state,
        personalInformation: {
          ...state.personalInformation,
          ...action.patch,
        },
      });

    case "PREFILL_FROM_AUTH": {
      const nextFullName = state.personalInformation.full_name.trim()
        ? state.personalInformation.full_name
        : action.fullName;
      const nextEmail = state.personalInformation.email.trim()
        ? state.personalInformation.email
        : action.email;
      if (
        nextFullName === state.personalInformation.full_name &&
        nextEmail === state.personalInformation.email
      ) {
        return state;
      }
      return {
        ...state,
        personalInformation: {
          ...state.personalInformation,
          full_name: nextFullName,
          email: nextEmail,
        },
      };
    }

    case "SET_STAGE": {
      const highest =
        STAGE_ORDER[action.stage] > STAGE_ORDER[state.highestStageReached]
          ? action.stage
          : state.highestStageReached;
      return bump({
        ...state,
        currentStage: action.stage,
        highestStageReached: highest,
      });
    }

    case "SET_SECTION":
      return bump({
        ...state,
        currentSection: action.section,
      });

    case "SET_METHOD":
      return bump({
        ...state,
        creationMethod: action.method,
        currentStage: "details",
        highestStageReached:
          state.highestStageReached === "welcome"
            ? "details"
            : state.highestStageReached,
      });

    case "UPSERT_EDUCATION": {
      const exists = state.education.some((e) => e.id === action.item.id);
      return bump({
        ...state,
        education: exists
          ? state.education.map((e) => (e.id === action.item.id ? action.item : e))
          : [...state.education, action.item],
      });
    }

    case "REMOVE_EDUCATION":
      return bump({
        ...state,
        education: state.education.filter((e) => e.id !== action.id),
      });

    case "ADD_SKILL": {
      const normalized = normalizeSkillCanonical(action.skill.name);
      if (!normalized.canonical) return state;
      const exists = state.skills.some(
        (s) =>
          normalizeSkillCanonical(s.name).canonical.toLowerCase() ===
          normalized.canonical.toLowerCase()
      );
      if (exists) return state;
      return bump({
        ...state,
        skills: [
          ...state.skills,
          {
            id: action.skill.id || createDraftUuid(),
            name: normalized.canonical,
            category: action.skill.category ?? normalized.category,
            customCategoryLabel: action.skill.customCategoryLabel,
          },
        ],
      });
    }

    case "UPDATE_SKILL_CATEGORY":
      return bump({
        ...state,
        skills: state.skills.map((s) =>
          s.id === action.id
            ? { ...s, category: action.category, customCategoryLabel: undefined }
            : s
        ),
      });

    case "REMOVE_SKILL":
      return bump({
        ...state,
        skills: state.skills.filter((s) => s.id !== action.id),
      });

    case "UPSERT_PROJECT": {
      const exists = state.projects.some((p) => p.id === action.item.id);
      return bump({
        ...state,
        projects: exists
          ? state.projects.map((p) => (p.id === action.item.id ? action.item : p))
          : [...state.projects, action.item],
      });
    }

    case "REMOVE_PROJECT":
      return bump({
        ...state,
        projects: state.projects.filter((p) => p.id !== action.id),
      });

    case "UPSERT_EXPERIENCE": {
      const exists = state.experiences.some((x) => x.id === action.item.id);
      return bump({
        ...state,
        experiences: exists
          ? state.experiences.map((x) => (x.id === action.item.id ? action.item : x))
          : [...state.experiences, action.item],
      });
    }

    case "REMOVE_EXPERIENCE":
      return bump({
        ...state,
        experiences: state.experiences.filter((x) => x.id !== action.id),
      });

    case "UPSERT_ADDITIONAL": {
      const exists = state.additionalItems.some((a) => a.id === action.item.id);
      return bump({
        ...state,
        additionalItems: exists
          ? state.additionalItems.map((a) =>
              a.id === action.item.id ? action.item : a
            )
          : [...state.additionalItems, action.item],
      });
    }

    case "REMOVE_ADDITIONAL":
      return bump({
        ...state,
        additionalItems: state.additionalItems.filter((a) => a.id !== action.id),
      });

    case "TOGGLE_EXPERIENCE_TRACK": {
      const has = state.experienceSelections.includes(action.track);
      let next: ExperienceTrackOption[];
      if (has) {
        next = state.experienceSelections.filter((t) => t !== action.track);
      } else if (action.track === "no_experience") {
        // Switching on "No experience yet" preserves projects but clears paid work checkboxes cleanly or coexists with projects
        next = [
          ...state.experienceSelections.filter(
            (t) => t === "projects" || t === "volunteering"
          ),
          "no_experience",
        ];
      } else {
        next = [
          ...state.experienceSelections.filter((t) => t !== "no_experience"),
          action.track,
        ];
      }
      return bump({
        ...state,
        experienceSelections: next,
      });
    }

    default:
      return state;
  }
}

export function hasDraftUserProgress(draft: OnboardingDraftState): boolean {
  if (draft.education.length > 0) return true;
  if (draft.skills.length > 0) return true;
  if (draft.projects.length > 0) return true;
  if (draft.experiences.length > 0) return true;
  if (draft.additionalItems.length > 0) return true;
  if (draft.personalInformation.summary.trim().length > 0) return true;
  if (draft.targetRole.trim().length > 0 || draft.careerStage !== null) return true;
  return draft.currentStage !== "welcome" && draft.revision > 0;
}

export function useOnboardingDraft(uid: string | null) {
  const effectiveUid = uid ?? "__pending__";
  const [draft, dispatch] = useReducer(
    draftReducer,
    effectiveUid,
    createEmptyOnboardingDraft
  );
  const [persistedMeta, setPersistedMeta] = useState<{
    uid: string;
    revision: number;
    ok: boolean;
    reason?: "saved" | "quota" | "unavailable" | "error";
  } | null>(null);
  const [recoveryState, setRecoveryState] = useState<{
    uid: string | null;
    resolved: boolean;
    stored: OnboardingDraftState | null;
  }>({ uid: null, resolved: false, stored: null });
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine !== false : true
  );

  // Transient in-memory AI review state (never persists unaccepted AI output)
  const [pendingAiSuggestion, setPendingAiSuggestion] =
    useState<OnboardingAISuggestionReviewItem | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<UndoAiSnapshot | null>(null);

  const prevUidRef = useRef<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftRef = useRef(draft);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  // Reset + inspect IndexedDB asynchronously when authenticated UID changes
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    const isUidSwitch = prevUidRef.current !== null && prevUidRef.current !== uid;
    prevUidRef.current = uid;

    void readOnboardingDraft(uid).then((stored) => {
      if (cancelled) return;
      if (isUidSwitch) {
        dispatch({ type: "RESET", uid });
        setPendingAiSuggestion(null);
        setUndoSnapshot(null);
      }
      setRecoveryState({
        uid,
        resolved: true,
        stored: stored && hasDraftUserProgress(stored) ? stored : null,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [uid]);

  const recoveryResolved = uid ? recoveryState.uid === uid && recoveryState.resolved : true;
  const recoverableDraft =
    uid && recoveryState.uid === uid ? recoveryState.stored : null;

  // Trailing 350ms IndexedDB autosave on user changes
  useEffect(() => {
    if (!uid || !recoveryResolved) return;
    if (draft.revision === 0) return;

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    const revisionToSave = draft.revision;
    const snapshot = draft;
    saveTimerRef.current = setTimeout(() => {
      void writeOnboardingDraftDetailed({ ...snapshot, uid }).then((result) => {
        setPersistedMeta({
          uid,
          revision: revisionToSave,
          ok: result.ok,
          reason: result.reason,
        });
      });
    }, 350);

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [draft, uid, recoveryResolved]);

  // Update online status cleanly via browser events
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOffline = () => setIsOnline(false);
    const handleOnline = () => setIsOnline(true);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  let saveStatus: LocalSaveStatus = "idle";
  if (uid && recoveryResolved && draft.revision > 0) {
    if (persistedMeta && persistedMeta.uid === uid && persistedMeta.revision === draft.revision) {
      if (!persistedMeta.ok) {
        saveStatus = "error";
      } else {
        saveStatus = isOnline ? "saved" : "offline-saved";
      }
    } else {
      saveStatus = "saving";
    }
  }

  const resumeSavedDraft = useCallback(() => {
    if (!recoverableDraft || !uid) return;
    dispatch({ type: "HYDRATE_DRAFT", draft: recoverableDraft });
    setRecoveryState({ uid, resolved: true, stored: null });
    setPersistedMeta({
      uid,
      revision: recoverableDraft.revision,
      ok: true,
    });
  }, [recoverableDraft, uid]);

  const discardSavedDraft = useCallback(async () => {
    if (uid) {
      await clearUserOnboardingDraft(uid);
      dispatch({ type: "RESET", uid });
    }
    setRecoveryState({ uid: uid ?? null, resolved: true, stored: null });
    setPendingAiSuggestion(null);
    setUndoSnapshot(null);
    setPersistedMeta(null);
  }, [uid]);

  const recordUndoSnapshot = useCallback(
    (label: string, targetKey: string) => {
      setUndoSnapshot({
        label,
        targetKey,
        previousDraft: structuredClone(draftRef.current),
      });
    },
    []
  );

  const undoLastAiAccept = useCallback(() => {
    if (!undoSnapshot) return;
    dispatch({ type: "HYDRATE_DRAFT", draft: undoSnapshot.previousDraft });
    setUndoSnapshot(null);
  }, [undoSnapshot]);

  const storageErrorReason =
    persistedMeta && !persistedMeta.ok ? persistedMeta.reason ?? "error" : null;

  return {
    draft,
    dispatch,
    saveStatus,
    storageErrorReason,
    recoverableDraft,
    recoveryResolved,
    resumeSavedDraft,
    discardSavedDraft,
    pendingAiSuggestion,
    setPendingAiSuggestion,
    undoSnapshot,
    recordUndoSnapshot,
    undoLastAiAccept,
  };
}

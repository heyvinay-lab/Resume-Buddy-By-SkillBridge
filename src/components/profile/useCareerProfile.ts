"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOptionalQueryClient } from "@/components/providers/QueryProvider";
import {
  ApiClientError,
  createMasterBankItems,
  deleteMasterBankItem,
  fetchMasterBank,
  reorderMasterBankItems,
  updateMasterBankItem,
  updateProfile,
  type MasterBankItemInput,
  type MasterBankResponse,
  type ProfileUpdatePayload,
} from "@/lib/api/client";
import { runCoalescedSave } from "@/lib/master-bank/autosave-queue";
import {
  clearUserLocalProfileDraft,
  hashProfileDraftPayload,
  readLocalProfileDraft,
  saveLocalProfileDraft,
} from "@/lib/master-bank/local-profile-drafts";
import {
  mergeUniqueMasterBankItems,
  subscribeMasterBankUpdated,
} from "@/lib/master-bank/events";
import { queryKeys } from "@/lib/query/query-keys";
import { normalizeImportedUrl } from "@/lib/resume/links";
import { safeRandomUuid } from "@/lib/uuid";
import type { MasterBankItem, MasterBankItemType, Profile } from "@/types/resume";
import {
  isDraftEqual,
  normalizeUrlInput,
  profileToDraft,
  validateProfileDraft,
  type ProfileDraft,
} from "./profile-sections";
import type { EntryFormDraftState } from "./sections/RepeatableEntriesSection";

export type CareerProfileSaveStatus =
  | "saved"
  | "saving"
  | "dirty"
  | "error"
  | "offline";

const AUTOSAVE_DEBOUNCE_MS = 900;
const AUTOSAVE_MAX_WAIT_MS = 3500;

function emptyDraft(): ProfileDraft {
  return {
    full_name: "",
    email: "",
    phone: "",
    location: "",
    linkedin_url: "",
    github_url: "",
    portfolio_url: "",
    social_links: [],
    summary: "",
    languages: [],
  };
}

function buildProfilePayload(draft: ProfileDraft): ProfileUpdatePayload {
  const cleanedLanguages = draft.languages
    .map((entry) => ({
      name: entry.name.trim(),
      proficiency: entry.proficiency.trim() || "Fluent",
    }))
    .filter((entry) => entry.name.length > 0)
    .slice(0, 12);

  const seenUrls = new Set<string>();
  for (const primary of [draft.portfolio_url, draft.github_url, draft.linkedin_url]) {
    const norm = normalizeImportedUrl(primary);
    if (norm) seenUrls.add(norm.toLowerCase());
  }

  const cleanedSocialLinks = [];
  for (const link of draft.social_links) {
    const trimmedUrl = link.url.trim();
    if (!trimmedUrl) continue;
    const normalized = normalizeImportedUrl(trimmedUrl);
    if (!normalized) continue;
    if (seenUrls.has(normalized.toLowerCase())) continue;
    seenUrls.add(normalized.toLowerCase());
    cleanedSocialLinks.push({
      id: link.id || safeRandomUuid(),
      label: link.label.trim(),
      url: normalized,
    });
    if (cleanedSocialLinks.length >= 12) break;
  }

  return {
    full_name: draft.full_name.trim(),
    email: draft.email.trim() || null,
    phone: draft.phone.trim() || null,
    location: draft.location.trim() || null,
    linkedin_url: draft.linkedin_url.trim() ? normalizeUrlInput(draft.linkedin_url) : null,
    github_url: draft.github_url.trim() ? normalizeUrlInput(draft.github_url) : null,
    portfolio_url: draft.portfolio_url.trim() ? normalizeUrlInput(draft.portfolio_url) : null,
    social_links: cleanedSocialLinks,
    summary: draft.summary.trim() || null,
    languages: cleanedLanguages,
  };
}

export function useCareerProfile(options: {
  uid: string | null;
  authLoading: boolean;
  onErrorToast: (msg: string) => void;
  onSuccessToast: (msg: string) => void;
  onInfoToast: (msg: string, action?: { actionLabel: string; onAction: () => void }) => void;
}) {
  const { uid, authLoading, onErrorToast, onSuccessToast, onInfoToast } = options;
  const queryClient = useOptionalQueryClient();
  const initialCached = uid
    ? queryClient?.getQueryData<MasterBankResponse>(queryKeys.careerProfile(uid))
    : undefined;

  const [loading, setLoading] = useState(!initialCached);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savedProfile, setSavedProfile] = useState<Profile | null>(
    () => initialCached?.profile ?? null
  );
  const [draft, setDraft] = useState<ProfileDraft>(() =>
    initialCached ? profileToDraft(initialCached.profile) : emptyDraft()
  );
  const [items, setItems] = useState<MasterBankItem[]>(
    () => initialCached?.items ?? []
  );
  const [pendingEntryDrafts, setPendingEntryDrafts] = useState<
    Partial<Record<Exclude<MasterBankItemType, "skill">, EntryFormDraftState>>
  >({});

  const [saveStatus, setSaveStatus] = useState<CareerProfileSaveStatus>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [localBackedUp, setLocalBackedUp] = useState(false);

  const editVersionRef = useRef(0);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxWaitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightSaveRef = useRef(false);
  const inFlightEntryLockRef = useRef(false);
  const itemMutationVersionRef = useRef<Map<string, number>>(new Map());
  const itemQueueRef = useRef<Map<string, Promise<unknown>>>(new Map());
  const latestDraftRef = useRef<ProfileDraft>(draft);
  const lastSavedHashRef = useRef<string>(
    initialCached ? JSON.stringify(buildProfilePayload(profileToDraft(initialCached.profile))) : ""
  );

  const syncCareerProfileCache = useCallback(
    (nextProfile: Profile | null, nextItems?: MasterBankItem[]) => {
      if (!uid || !queryClient) return;
      queryClient.setQueryData<MasterBankResponse>(
        queryKeys.careerProfile(uid),
        (prev) => ({
          status: prev?.status ?? "ok",
          profile: nextProfile ?? prev?.profile ?? ({ id: uid } as Profile),
          items: nextItems ?? prev?.items ?? [],
        })
      );
    },
    [uid, queryClient]
  );

  const validation = useMemo(() => validateProfileDraft(draft), [draft]);

  const savedComparableDraft = useMemo(
    () => (savedProfile ? profileToDraft(savedProfile) : emptyDraft()),
    [savedProfile]
  );

  const isDirty = useMemo(
    () => Boolean(savedProfile) && !isDraftEqual(draft, savedComparableDraft),
    [draft, savedComparableDraft, savedProfile]
  );

  const clearDebounceTimer = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const clearScheduledSave = useCallback(() => {
    clearDebounceTimer();
    if (maxWaitTimerRef.current) {
      clearTimeout(maxWaitTimerRef.current);
      maxWaitTimerRef.current = null;
    }
  }, [clearDebounceTimer]);

  useEffect(() => clearScheduledSave, [clearScheduledSave]);

  const applyLoadedPayload = useCallback(
    async (res: { profile: Profile; items: MasterBankItem[] }) => {
      setSavedProfile(res.profile);
      const serverDraft = profileToDraft(res.profile);
      const serverHash = JSON.stringify(buildProfilePayload(serverDraft));
      lastSavedHashRef.current = serverHash;
      setItems(res.items);

      if (uid) {
        const localRec = await readLocalProfileDraft(uid);
        if (
          localRec?.dirty &&
          localRec.payloadHash &&
          localRec.payloadHash !== hashProfileDraftPayload(buildProfilePayload(serverDraft)) &&
          (!res.profile.updated_at ||
            localRec.baseUpdatedAt === res.profile.updated_at ||
            localRec.updatedAtMs > Date.parse(res.profile.updated_at))
        ) {
          latestDraftRef.current = localRec.draft;
          setDraft(localRec.draft);
          editVersionRef.current = 1;
          setLocalBackedUp(true);
          setSaveStatus(
            typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "dirty"
          );
          setSaveError(null);
          syncCareerProfileCache(res.profile, res.items);
          onInfoToast("Restored unsaved Career Profile edits from this device.");
          return;
        }
      }

      latestDraftRef.current = serverDraft;
      setDraft(serverDraft);
      editVersionRef.current = 0;
      setLocalBackedUp(false);
      setSaveStatus("saved");
      setSaveError(null);
      syncCareerProfileCache(res.profile, res.items);
    },
    [uid, onInfoToast, syncCareerProfileCache]
  );

  const loadFromServer = useCallback(async () => {
    if (!uid) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = queryClient
        ? await queryClient.fetchQuery({
            queryKey: queryKeys.careerProfile(uid),
            queryFn: ({ signal }) => fetchMasterBank(undefined, signal),
            staleTime: 0,
          })
        : await fetchMasterBank();
      await applyLoadedPayload(res);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to load your Career Profile. Please retry.";
      setLoadError(msg);
      onErrorToast(msg);
    } finally {
      setLoading(false);
    }
  }, [uid, queryClient, onErrorToast, applyLoadedPayload]);

  const hasPendingEntryDraft = useMemo(
    () => Object.values(pendingEntryDrafts).some(Boolean),
    [pendingEntryDrafts]
  );

  const setPendingEntryDraft = useCallback(
    (type: Exclude<MasterBankItemType, "skill">, next: EntryFormDraftState | null) => {
      setPendingEntryDrafts((prev) => {
        if (!next) {
          if (!(type in prev)) return prev;
          const copy = { ...prev };
          delete copy[type];
          return copy;
        }
        return { ...prev, [type]: next };
      });
    },
    []
  );

  // Deduplicated cached load for the keyed user session
  useEffect(() => {
    if (authLoading || !uid) return;
    let active = true;

    async function fetchInitial() {
      try {
        const res = queryClient
          ? await queryClient.fetchQuery({
              queryKey: queryKeys.careerProfile(uid!),
              queryFn: ({ signal }) => fetchMasterBank(undefined, signal),
              staleTime: 5 * 60_000,
            })
          : await fetchMasterBank();
        if (!active) return;
        await applyLoadedPayload(res);
      } catch (err) {
        if (!active) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Unable to load your Career Profile. Please retry.";
        setLoadError(msg);
        onErrorToast(msg);
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchInitial();
    return () => {
      active = false;
    };
  }, [uid, authLoading, queryClient, onErrorToast, applyLoadedPayload]);

  // Sync external updates (e.g. import events) without clobbering active typing
  useEffect(() => {
    return subscribeMasterBankUpdated((detail) => {
      if (detail.profile) {
        const nextDraft = profileToDraft(detail.profile);
        latestDraftRef.current = nextDraft;
        setSavedProfile(detail.profile);
        setDraft(nextDraft);
        setSaveStatus("saved");
        setSaveError(null);
      }
      if (detail.items) {
        const nextItems = detail.items;
        setItems((prev) => mergeUniqueMasterBankItems(prev, nextItems));
      }
    });
  }, []);

  const persistProfileDraft = useCallback(
    async (explicit = false): Promise<boolean> => {
      clearScheduledSave();
      if (!savedProfile) return false;

      const currentDraft = latestDraftRef.current;
      const currentValidation = validateProfileDraft(currentDraft);
      if (currentValidation.hasErrors) {
        if (explicit) {
          onErrorToast("Fix the highlighted validation errors before saving.");
        }
        return false;
      }

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setSaveStatus("offline");
        setSaveError("You appear to be offline. Your edits are preserved here until reconnected.");
        return false;
      }

      const payloadCandidate = buildProfilePayload(currentDraft);
      const candidateHash = JSON.stringify(payloadCandidate);
      if (!explicit && candidateHash === lastSavedHashRef.current) {
        setSaveStatus("saved");
        setSaveError(null);
        return true;
      }

      return runCoalescedSave({
        isInFlight: () => inFlightSaveRef.current,
        setInFlight: (active) => {
          inFlightSaveRef.current = active;
        },
        getCurrentVersion: () => editVersionRef.current,
        runSave: async (submittedVersion) => {
          setSaveStatus("saving");
          setSaveError(null);

          try {
            const payload = buildProfilePayload(latestDraftRef.current);
            const submittedHash = JSON.stringify(payload);
            const res = await updateProfile(payload);
            lastSavedHashRef.current = submittedHash;
            setSavedProfile(res.profile);
            syncCareerProfileCache(res.profile);

            if (editVersionRef.current === submittedVersion) {
              // Preserve unfinished blank rows (e.g. user clicked + Add Language mid-typing)
              setSaveStatus("saved");
              setSaveError(null);
              setLocalBackedUp(false);
              if (uid) {
                void clearUserLocalProfileDraft(uid);
              }
            } else {
              setSaveStatus("dirty");
            }
            if (explicit) {
              onSuccessToast("Career Profile saved.");
            }
            return true;
          } catch (err) {
            const isSessionExpired = err instanceof ApiClientError && err.status === 401;
            const msg = isSessionExpired
              ? "Your session expired. Sign in again in a separate tab or retry after signing in — your unsaved edits are still here."
              : err instanceof Error
                ? err.message
                : "Unable to save your changes. Please retry.";
            setSaveStatus(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error");
            setSaveError(msg);
            if (explicit || isSessionExpired) {
              onErrorToast(msg);
            }
            return false;
          }
        },
      });
    },
    [clearScheduledSave, savedProfile, uid, onErrorToast, onSuccessToast, syncCareerProfileCache]
  );

  const updateDraft = useCallback(
    (updater: (prev: ProfileDraft) => ProfileDraft) => {
      clearDebounceTimer();
      editVersionRef.current += 1;
      let computedNext: ProfileDraft | null = null;
      setDraft((prev) => {
        const next = updater(prev);
        computedNext = next;
        latestDraftRef.current = next;
        return next;
      });
      setSaveError(null);
      setSaveStatus(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "dirty");
      const draftToPersist = computedNext ?? latestDraftRef.current;
      if (uid && savedProfile) {
        const payload = buildProfilePayload(draftToPersist);
        void saveLocalProfileDraft(uid, {
          baseUpdatedAt: savedProfile.updated_at ?? null,
          dirty: JSON.stringify(payload) !== lastSavedHashRef.current,
          payloadHash: hashProfileDraftPayload(payload),
          draft: draftToPersist,
        }).then((result) => {
          setLocalBackedUp(result.ok);
          if (result.reason === "quota") {
            setSaveError("Browser storage is full — save to cloud or export before closing.");
          }
        });
      }
    },
    [clearDebounceTimer, savedProfile, uid]
  );

  // Debounced autosave with bounded maxWait whenever draft is dirty and valid
  useEffect(() => {
    if (!savedProfile || !isDirty || validation.hasErrors) {
      clearScheduledSave();
      return;
    }

    clearDebounceTimer();
    debounceTimerRef.current = setTimeout(() => {
      void persistProfileDraft(false);
    }, AUTOSAVE_DEBOUNCE_MS);

    if (!maxWaitTimerRef.current) {
      maxWaitTimerRef.current = setTimeout(() => {
        maxWaitTimerRef.current = null;
        void persistProfileDraft(false);
      }, AUTOSAVE_MAX_WAIT_MS);
    }

    return clearDebounceTimer;
  }, [
    draft,
    isDirty,
    validation.hasErrors,
    savedProfile,
    clearDebounceTimer,
    clearScheduledSave,
    persistProfileDraft,
  ]);

  // Subscribe to browser online / offline events cleanly
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOnline = () => {
      if (isDirty && !validateProfileDraft(latestDraftRef.current).hasErrors) {
        void persistProfileDraft(false);
      } else {
        setSaveStatus(isDirty ? "dirty" : "saved");
      }
    };
    const handleOffline = () => {
      clearScheduledSave();
      setSaveStatus("offline");
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [isDirty, persistProfileDraft, clearScheduledSave]);

  // Protect unsaved changes on tab close/reload
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hasUnsaved =
      isDirty ||
      hasPendingEntryDraft ||
      saveStatus === "saving" ||
      saveStatus === "error" ||
      saveStatus === "offline";
    if (!hasUnsaved) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, hasPendingEntryDraft, saveStatus]);

  const resetDraftToSaved = useCallback(() => {
    if (!savedProfile) return;
    clearScheduledSave();
    const previousDirtyDraft = latestDraftRef.current;
    const reverted = profileToDraft(savedProfile);
    latestDraftRef.current = reverted;
    setDraft(reverted);
    editVersionRef.current = 0;
    setLocalBackedUp(false);
    if (uid) {
      void clearUserLocalProfileDraft(uid);
    }
    setSaveStatus("saved");
    setSaveError(null);
    onInfoToast("Reverted unsaved profile changes.", {
      actionLabel: "Undo",
      onAction: () => {
        updateDraft(() => previousDirtyDraft);
      },
    });
  }, [savedProfile, uid, clearScheduledSave, onInfoToast, updateDraft]);

  const createEntry = useCallback(
    async (payload: MasterBankItemInput): Promise<MasterBankItem | null> => {
      if (inFlightEntryLockRef.current) return null;
      inFlightEntryLockRef.current = true;
      setSaveStatus("saving");
      setSaveError(null);
      try {
        const sameSection = items.filter((i) => i.item_type === payload.item_type);
        const nextSort =
          sameSection.length > 0
            ? Math.max(...sameSection.map((i) => i.sort_order)) + 1
            : 0;
        const res = await createMasterBankItems(
          { ...payload, sort_order: payload.sort_order ?? nextSort },
          onErrorToast
        );
        setItems((prev) => {
          const next = mergeUniqueMasterBankItems(prev, res.items);
          syncCareerProfileCache(res.profile, next);
          return next;
        });
        setSavedProfile(res.profile);
        setSaveStatus(isDirty ? "dirty" : "saved");
        onSuccessToast("Entry added to your Career Profile.");
        return res.items[0] ?? null;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Unable to add entry. Please retry.";
        setSaveStatus("error");
        setSaveError(msg);
        return null;
      } finally {
        inFlightEntryLockRef.current = false;
      }
    },
    [items, isDirty, onErrorToast, onSuccessToast, syncCareerProfileCache]
  );

  const updateEntry = useCallback(
    async (id: string, updates: Partial<MasterBankItemInput>): Promise<MasterBankItem | null> => {
      const target = items.find((item) => item.id === id);
      if (target?.item_type === "skill") {
        const nextVersion = (itemMutationVersionRef.current.get(id) ?? 0) + 1;
        itemMutationVersionRef.current.set(id, nextVersion);
        const optimisticItem: MasterBankItem = {
          ...target,
          ...(updates.title !== undefined ? { title: updates.title } : {}),
          ...(updates.tags !== undefined ? { tags: [...updates.tags] } : {}),
          ...(updates.sort_order !== undefined ? { sort_order: updates.sort_order } : {}),
        };
        setItems((prev) => {
          const next = prev.map((item) => (item.id === id ? optimisticItem : item));
          syncCareerProfileCache(null, next);
          return next;
        });
        setSaveStatus("saving");
        setSaveError(null);

        const prevTask = itemQueueRef.current.get(id) ?? Promise.resolve();
        const runTask = prevTask.then(async (): Promise<MasterBankItem | null> => {
          try {
            const res = await updateMasterBankItem(id, updates);
            // Reconcile server state only if no newer optimistic update superseded this one
            if ((itemMutationVersionRef.current.get(id) ?? 0) === nextVersion) {
              setItems((prev) => {
                const next = prev.map((item) => (item.id === id ? res.item : item));
                syncCareerProfileCache(null, next);
                return next;
              });
              setSaveStatus(isDirty ? "dirty" : "saved");
            }
            return res.item;
          } catch (err) {
            if ((itemMutationVersionRef.current.get(id) ?? 0) === nextVersion) {
              setItems((prev) => {
                const next = prev.map((item) => (item.id === id ? target : item));
                syncCareerProfileCache(null, next);
                return next;
              });
              const msg =
                err instanceof Error ? err.message : "Could not save skill change. Previous state restored.";
              setSaveStatus("error");
              setSaveError(msg);
              onErrorToast(msg);
            }
            return null;
          }
        });
        itemQueueRef.current.set(id, runTask);
        return runTask;
      }

      if (inFlightEntryLockRef.current) return null;
      inFlightEntryLockRef.current = true;
      setSaveStatus("saving");
      setSaveError(null);
      try {
        const res = await updateMasterBankItem(id, updates, onErrorToast);
        setItems((prev) => {
          const next = prev.map((item) => (item.id === id ? res.item : item));
          syncCareerProfileCache(null, next);
          return next;
        });
        setSaveStatus(isDirty ? "dirty" : "saved");
        onSuccessToast("Entry updated.");
        return res.item;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Unable to update entry. Please retry.";
        setSaveStatus("error");
        setSaveError(msg);
        return null;
      } finally {
        inFlightEntryLockRef.current = false;
      }
    },
    [items, isDirty, onErrorToast, onSuccessToast, syncCareerProfileCache]
  );

  const duplicateEntry = useCallback(
    async (source: MasterBankItem): Promise<MasterBankItem | null> => {
      const baseTitle = source.title.trim();
      const copyTitle = baseTitle.endsWith("(Copy)")
        ? baseTitle
        : `${baseTitle} (Copy)`.slice(0, 240);
      return createEntry({
        item_type: source.item_type,
        title: copyTitle,
        subtitle: source.subtitle,
        location: source.location,
        start_date: source.start_date,
        end_date: source.end_date,
        is_current: source.is_current,
        bullets: [...source.bullets],
        tags: [...source.tags],
        metadata: { ...source.metadata },
      });
    },
    [createEntry]
  );

  const deleteEntry = useCallback(
    async (id: string): Promise<boolean> => {
      if (inFlightEntryLockRef.current) return false;
      inFlightEntryLockRef.current = true;
      setSaveStatus("saving");
      setSaveError(null);
      try {
        await deleteMasterBankItem(id, onErrorToast);
        setItems((prev) => {
          const next = prev.filter((item) => item.id !== id);
          syncCareerProfileCache(null, next);
          return next;
        });
        setSaveStatus(isDirty ? "dirty" : "saved");
        onInfoToast("Entry removed from your Career Profile.");
        return true;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Unable to remove entry. Please retry.";
        setSaveStatus("error");
        setSaveError(msg);
        return false;
      } finally {
        inFlightEntryLockRef.current = false;
      }
    },
    [isDirty, onErrorToast, onInfoToast, syncCareerProfileCache]
  );

  const reorderSectionEntries = useCallback(
    async (itemType: MasterBankItemType, reorderedSectionItems: MasterBankItem[]) => {
      const updates = reorderedSectionItems.map((item, idx) => ({
        id: item.id,
        sort_order: idx,
      }));
      const orderMap = new Map(updates.map((u) => [u.id, u.sort_order]));
      const snapshot = items;

      const nextItems = items.map((item) =>
        item.item_type === itemType && orderMap.has(item.id)
          ? { ...item, sort_order: orderMap.get(item.id) ?? item.sort_order }
          : item
      );
      setItems(nextItems);
      syncCareerProfileCache(null, nextItems);
      setSaveStatus("saving");
      try {
        await reorderMasterBankItems(updates, onErrorToast);
        setSaveStatus(isDirty ? "dirty" : "saved");
      } catch {
        setItems(snapshot);
        syncCareerProfileCache(null, snapshot);
        setSaveStatus("error");
        setSaveError("Could not reorder entries. Restored previous order.");
      }
    },
    [items, isDirty, onErrorToast, syncCareerProfileCache]
  );

  const applyImportedResult = useCallback(
    (nextProfile: Profile, importedItems: MasterBankItem[]) => {
      setSavedProfile(nextProfile);
      const nextDraft = profileToDraft(nextProfile);
      latestDraftRef.current = nextDraft;
      setDraft(nextDraft);
      editVersionRef.current = 0;
      if (importedItems.length > 0) {
        setItems((prev) => {
          const next = mergeUniqueMasterBankItems(prev, importedItems);
          syncCareerProfileCache(nextProfile, next);
          return next;
        });
      } else {
        syncCareerProfileCache(nextProfile);
      }
      setSaveStatus("saved");
      setSaveError(null);
    },
    [syncCareerProfileCache]
  );

  return {
    loading,
    loadError,
    reloadProfile: loadFromServer,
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
    saveProfileNow: persistProfileDraft,
    resetDraftToSaved,
    createEntry,
    updateEntry,
    duplicateEntry,
    deleteEntry,
    reorderSectionEntries,
    applyImportedResult,
  };
}

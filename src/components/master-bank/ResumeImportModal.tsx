"use client";

import { useCallback, useRef, useState } from "react";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import {
  Check,
  FileText,
  ListChecks,
  Loader2,
  X,
} from "lucide-react";
import {
  countNonWhitespaceChars,
  MIN_PASTE_NON_WS_CHARS,
  ResumeSourceInput,
  type ResumeInputTab,
} from "@/components/resume/ResumeSourceInput";
import { useAuth } from "@/components/auth/AuthProvider";
import { useOptionalQueryClient } from "@/components/providers/QueryProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { queryKeys } from "@/lib/query/query-keys";
import {
  ApiClientError,
  createMasterBankItems,
  ingestResume,
  updateProfile,
  type MasterBankItemInput,
  type ProfileUpdatePayload,
} from "@/lib/api/client";
import type { ParsedResumeDraft } from "@/lib/ai/schemas";
import { dispatchMasterBankUpdated } from "@/lib/master-bank/events";
import type { MasterBankItem, Profile } from "@/types/resume";

interface ResumeImportModalProps {
  open: boolean;
  existingProfile?: Profile | null;
  existingItems?: MasterBankItem[];
  onClose: () => void;
  onSwitchToManual: () => void;
  onImported: (profile: Profile, items: MasterBankItem[]) => void;
}

type ProfileMergePolicy = "keep_existing" | "fill_empty" | "replace_extracted";

interface DraftItemRow {
  selected: boolean;
  isDuplicate: boolean;
  item: MasterBankItemInput;
}

function normalizeMatchKey(
  itemType: string,
  title: string | null | undefined,
  subtitle?: string | null
): string {
  const cleanTitle = (title ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  const cleanSub = (subtitle ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  return `${itemType}::${cleanTitle}::${cleanSub}`;
}

export function ResumeImportModal({
  open,
  existingProfile = null,
  existingItems = [],
  onClose,
  onSwitchToManual,
  onImported,
}: ResumeImportModalProps) {
  const { user } = useAuth();
  const queryClient = useOptionalQueryClient();
  const { showToast } = useToast();

  const [mode, setMode] = useState<ResumeInputTab>("paste");
  const [rawText, setRawText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [busyAction, setBusyAction] = useState<"auto" | "preview" | "saving" | null>(
    null
  );
  const [error422, setError422] = useState<string | null>(null);

  const [draft, setDraft] = useState<ParsedResumeDraft | null>(null);
  const [profileMergePolicy, setProfileMergePolicy] =
    useState<ProfileMergePolicy>("fill_empty");
  const [rows, setRows] = useState<DraftItemRow[]>([]);
  const modalContainerRef = useRef<HTMLDivElement>(null);

  const resetAll = useCallback(() => {
    setDraft(null);
    setRows([]);
    setError422(null);
    setProfileMergePolicy("fill_empty");
    setRawText("");
    setSelectedFile(null);
  }, []);

  const resetDraftOnly = () => {
    setDraft(null);
    setRows([]);
    setError422(null);
    setProfileMergePolicy("fill_empty");
  };

  const handleClose = useCallback(() => {
    if (busyAction !== null) return;
    resetAll();
    onClose();
  }, [busyAction, resetAll, onClose]);

  useDialogA11y({
    open,
    onClose: handleClose,
    containerRef: modalContainerRef,
    closeOnEscape: busyAction === null,
  });

  if (!open) return null;

  const isSourceReady =
    mode === "paste"
      ? countNonWhitespaceChars(rawText) >= MIN_PASTE_NON_WS_CHARS
      : selectedFile !== null;

  const validateSource = (): boolean => {
    if (mode === "paste") {
      if (countNonWhitespaceChars(rawText) < MIN_PASTE_NON_WS_CHARS) {
        showToast({
          type: "error",
          message: `Paste at least ${MIN_PASTE_NON_WS_CHARS} characters of resume text first.`,
        });
        return false;
      }
      return true;
    }

    if (!selectedFile) {
      showToast({
        type: "error",
        message: "Select a .pdf or .docx file first.",
      });
      return false;
    }
    return true;
  };

  const runIngestion = async (autoSave: boolean) => {
    if (!validateSource()) return;

    setError422(null);
    setBusyAction(autoSave ? "auto" : "preview");
    try {
      const res = await ingestResume(
        mode === "file" && selectedFile
          ? { file: selectedFile, autoSave }
          : { rawText, autoSave }
      );

      if (autoSave) {
        const savedItems = res.saved_items ?? [];
        if (res.profile) {
          dispatchMasterBankUpdated({ profile: res.profile, items: savedItems });
          onImported(res.profile, savedItems);
        }
        showToast({
          type: savedItems.length > 0 ? "success" : "info",
          message:
            savedItems.length > 0
              ? `Saved ${savedItems.length} item(s) to your Profile.`
              : "Profile saved, but no individual career entries were detected.",
        });
        resetAll();
        onClose();
        return;
      }

      setDraft(res.draft);
      const existingTitleKeys = new Set(
        existingItems.map((existing) =>
          normalizeMatchKey(existing.item_type, existing.title, existing.subtitle)
        )
      );
      const existingTitleOnlyKeys = new Set(
        existingItems.map((existing) => normalizeMatchKey(existing.item_type, existing.title))
      );

      const nextRows: DraftItemRow[] = res.draft.items.map((item) => {
        const isDuplicate =
          existingTitleKeys.has(
            normalizeMatchKey(item.item_type, item.title, item.subtitle)
          ) ||
          existingTitleOnlyKeys.has(normalizeMatchKey(item.item_type, item.title));
        return {
          selected: !isDuplicate,
          isDuplicate,
          item,
        };
      });

      const hasExistingProfileData = Boolean(
        existingProfile?.full_name?.trim() || existingProfile?.summary?.trim()
      );
      setProfileMergePolicy(hasExistingProfileData ? "fill_empty" : "replace_extracted");
      setRows(nextRows);

      const dupCount = nextRows.filter((r) => r.isDuplicate).length;
      showToast({
        type: "success",
        message:
          dupCount > 0
            ? `Extracted ${nextRows.length} entries (${dupCount} already in Profile, unchecked by default).`
            : `Extracted ${nextRows.length} entries. Review and confirm below.`,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 422) {
        setError422(err.message);
      } else {
        showToast({
          type: "error",
          message:
            err instanceof Error
              ? err.message
              : "Could not parse resume input.",
        });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const toggleRow = (idx: number) => {
    setRows((prev) =>
      prev.map((row, i) =>
        i === idx ? { ...row, selected: !row.selected } : row
      )
    );
  };

  const updateRowTitle = (idx: number, title: string) => {
    setRows((prev) =>
      prev.map((row, i) =>
        i === idx ? { ...row, item: { ...row.item, title } } : row
      )
    );
  };

  const buildSelectedProfilePayload = (
    parsedDraft: ParsedResumeDraft
  ): ProfileUpdatePayload | undefined => {
    if (profileMergePolicy === "keep_existing") {
      return undefined;
    }

    const pickField = (
      incoming: string | null | undefined,
      current: string | null | undefined
    ): string | undefined => {
      const cleanIncoming = incoming?.trim();
      if (!cleanIncoming) return undefined;
      if (profileMergePolicy === "fill_empty" && current?.trim()) {
        return undefined;
      }
      return cleanIncoming;
    };

    const payload: ProfileUpdatePayload = {};
    const fullName = pickField(parsedDraft.profile.full_name, existingProfile?.full_name);
    if (fullName) payload.full_name = fullName;
    const email = pickField(parsedDraft.profile.email, existingProfile?.email);
    if (email) payload.email = email;
    const phone = pickField(parsedDraft.profile.phone, existingProfile?.phone);
    if (phone) payload.phone = phone;
    const location = pickField(parsedDraft.profile.location, existingProfile?.location);
    if (location) payload.location = location;
    const linkedin = pickField(parsedDraft.profile.linkedin_url, existingProfile?.linkedin_url);
    if (linkedin) payload.linkedin_url = linkedin;
    const github = pickField(parsedDraft.profile.github_url, existingProfile?.github_url);
    if (github) payload.github_url = github;
    const portfolio = pickField(parsedDraft.profile.portfolio_url, existingProfile?.portfolio_url);
    if (portfolio) payload.portfolio_url = portfolio;
    const summary = pickField(parsedDraft.profile.summary, existingProfile?.summary);
    if (summary) payload.summary = summary;

    if (
      parsedDraft.profile.languages.length > 0 &&
      (profileMergePolicy === "replace_extracted" ||
        (existingProfile?.languages?.length ?? 0) === 0)
    ) {
      payload.languages = parsedDraft.profile.languages;
    }

    return Object.keys(payload).length > 0 ? payload : undefined;
  };

  const handleImportSelected = async () => {
    if (!draft) return;
    const selectedItems = rows
      .filter((r) => r.selected && r.item.title.trim().length > 0)
      .map((r) => r.item);

    const profilePayload = buildSelectedProfilePayload(draft);

    if (selectedItems.length === 0 && !profilePayload) {
      showToast({
        type: "info",
        message: "Select at least one entry or profile update to import, or Cancel to keep everything unchanged.",
      });
      return;
    }

    setBusyAction("saving");
    try {
      if (selectedItems.length === 0 && profilePayload) {
        const res = await updateProfile(profilePayload, (msg) =>
          showToast({ type: "error", message: msg })
        );
        dispatchMasterBankUpdated({ profile: res.profile, items: [] });
        if (queryClient && user?.uid) {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.careerProfile(user.uid),
          });
        }
        onImported(res.profile, []);
        showToast({
          type: "success",
          message: "Profile header details updated.",
        });
      } else {
        const res = await createMasterBankItems(
          {
            profile: profilePayload,
            items: selectedItems,
          },
          (msg) => showToast({ type: "error", message: msg })
        );

        dispatchMasterBankUpdated({ profile: res.profile, items: res.items });
        if (queryClient && user?.uid) {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.careerProfile(user.uid),
          });
        }
        onImported(res.profile, res.items);
        showToast({
          type: "success",
          message: `Imported ${res.items.length} career entry(s) into your Profile.`,
        });
      }
      resetAll();
      onClose();
    } catch {
      // Handled via toast
    } finally {
      setBusyAction(null);
    }
  };

  const isBusy = busyAction !== null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="resume-import-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
    >
      <div
        ref={modalContainerRef}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-border bg-elevated shadow-xl dark:border-white/10"
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <p className="text-xs font-semibold text-accent dark:text-emerald-300">
              PDF · Word (.docx) · Pasted Text
            </p>
            <h2
              id="resume-import-modal-title"
              className="font-display text-lg font-bold text-ink"
            >
              AI Import to Profile
            </h2>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas hover:text-ink disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {!draft ? (
            <>
              <ResumeSourceInput
                mode={mode}
                onModeChange={setMode}
                rawText={rawText}
                onRawTextChange={setRawText}
                selectedFile={selectedFile}
                onFileSelect={setSelectedFile}
                disabled={isBusy}
                error422={error422}
                onClearError422={() => setError422(null)}
                rows={8}
                layoutIdPrefix="modal-import"
              />

              {error422 ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      resetAll();
                      onClose();
                      onSwitchToManual();
                    }}
                    className="text-xs font-semibold text-ink-muted underline-offset-4 hover:text-ink hover:underline"
                  >
                    Prefer manual entry? Switch to Add Entry →
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2.5 rounded-xl border border-border bg-canvas p-3.5 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      Contact &amp; Summary Merge Strategy
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      Detected from source: {draft.profile.full_name || "No name"}
                      {draft.profile.email ? ` • ${draft.profile.email}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={resetDraftOnly}
                    className="text-xs font-semibold text-accent hover:underline dark:text-emerald-300"
                  >
                    Change Source
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(
                    [
                      {
                        value: "fill_empty",
                        label: "Fill blank fields only",
                        hint: "Preserves existing values",
                      },
                      {
                        value: "keep_existing",
                        label: "Keep existing header",
                        hint: "Import career items only",
                      },
                      {
                        value: "replace_extracted",
                        label: "Replace matching",
                        hint: "Update header & summary",
                      },
                    ] as const
                  ).map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-xs transition ${
                        profileMergePolicy === opt.value
                          ? "border-accent/45 bg-accent-soft/60 text-ink dark:border-emerald-400/40 dark:bg-emerald-500/15"
                          : "border-border bg-surface text-ink-muted dark:border-white/10"
                      }`}
                    >
                      <input
                        type="radio"
                        name="profile-merge-policy"
                        checked={profileMergePolicy === opt.value}
                        onChange={() => setProfileMergePolicy(opt.value)}
                        className="mt-0.5 accent-accent"
                      />
                      <span>
                        <span className="block font-semibold text-ink">{opt.label}</span>
                        <span className="block text-[11px] text-ink-muted">{opt.hint}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {profileMergePolicy === "replace_extracted" &&
                (existingProfile?.full_name ||
                  existingProfile?.summary ||
                  existingProfile?.email ||
                  existingProfile?.phone) ? (
                  <p
                    role="alert"
                    className="rounded-lg border border-amber-300/70 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200"
                  >
                    Replace matching will overwrite your existing header contact details or summary where the imported resume has non-empty values.
                  </p>
                ) : null}
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <p className="font-medium">
                    Extracted Career Items ({rows.filter((r) => r.selected).length} selected of{" "}
                    {rows.length})
                  </p>
                  {rows.some((r) => r.isDuplicate) ? (
                    <span className="text-[11px]">
                      Matching entries unchecked to prevent duplicates
                    </span>
                  ) : null}
                </div>

                {rows.map((row, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl border p-3.5 ${
                      row.isDuplicate && !row.selected
                        ? "border-border/70 bg-canvas/50 opacity-80 dark:border-white/10"
                        : "border-border bg-surface dark:border-white/10"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={row.selected}
                        aria-label={`Select ${row.item.title}`}
                        onChange={() => toggleRow(idx)}
                        className="mt-1 h-4 w-4 accent-accent"
                      />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold uppercase text-accent dark:text-emerald-300">
                            {row.item.item_type}
                          </span>
                          {row.isDuplicate ? (
                            <span className="rounded-full border border-amber-300/60 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
                              Already in Profile
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                              New
                            </span>
                          )}
                          <input
                            type="text"
                            value={row.item.title}
                            onChange={(e) => updateRowTitle(idx, e.target.value)}
                            className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                          />
                        </div>
                        {row.item.subtitle ? (
                          <p className="text-xs text-ink-muted">
                            {row.item.subtitle}
                            {row.item.start_date
                              ? ` • ${row.item.start_date}${row.item.end_date ? ` – ${row.item.end_date}` : ""}`
                              : ""}
                          </p>
                        ) : null}
                        {row.item.tags && row.item.tags.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {row.item.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-md bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-muted"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        ) : null}
                        {row.item.bullets && row.item.bullets.length > 0 ? (
                          <ul className="list-disc space-y-0.5 pl-4 text-xs text-ink-muted">
                            {row.item.bullets.slice(0, 3).map((b, bIdx) => (
                              <li key={bIdx}>{b}</li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-border px-6 py-4 sm:flex-row">
          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <FileText className="h-3.5 w-3.5" />
            {draft
              ? "Review extracted details before updating your Profile"
              : "Review extracted entries before updating your Profile"}
          </div>
          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleClose}
              className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-ink-muted hover:text-ink disabled:opacity-40"
            >
              Cancel
            </button>

            {draft ? (
              <button
                type="button"
                onClick={handleImportSelected}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-ink hover:bg-primary-hover disabled:opacity-50"
              >
                {busyAction === "saving" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Confirm &amp; Import Selected
              </button>
            ) : (
              <button
                type="button"
                onClick={() => runIngestion(false)}
                disabled={isBusy || !isSourceReady}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-ink transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busyAction === "preview" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ListChecks className="h-3.5 w-3.5" />
                )}
                Extract &amp; Review
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

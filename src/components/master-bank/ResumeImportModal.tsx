"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  FileText,
  ListChecks,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import {
  countNonWhitespaceChars,
  MIN_PASTE_NON_WS_CHARS,
  ResumeSourceInput,
  type ResumeInputTab,
} from "@/components/resume/ResumeSourceInput";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiClientError,
  createMasterBankItems,
  ingestResume,
  type MasterBankItemInput,
  type ProfileUpdatePayload,
} from "@/lib/api/client";
import type { ParsedResumeDraft } from "@/lib/ai/schemas";
import { dispatchMasterBankUpdated } from "@/lib/master-bank/events";
import type { MasterBankItem, Profile } from "@/types/resume";

interface ResumeImportModalProps {
  open: boolean;
  onClose: () => void;
  onSwitchToManual: () => void;
  onImported: (profile: Profile, items: MasterBankItem[]) => void;
}

interface DraftItemRow {
  selected: boolean;
  item: MasterBankItemInput;
}

export function ResumeImportModal({
  open,
  onClose,
  onSwitchToManual,
  onImported,
}: ResumeImportModalProps) {
  const { showToast } = useToast();

  const [mode, setMode] = useState<ResumeInputTab>("paste");
  const [rawText, setRawText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [busyAction, setBusyAction] = useState<"auto" | "preview" | "saving" | null>(
    null
  );
  const [error422, setError422] = useState<string | null>(null);

  const [draft, setDraft] = useState<ParsedResumeDraft | null>(null);
  const [importProfile, setImportProfile] = useState(true);
  const [rows, setRows] = useState<DraftItemRow[]>([]);

  const resetAll = useCallback(() => {
    setDraft(null);
    setRows([]);
    setError422(null);
    setImportProfile(true);
    setRawText("");
    setSelectedFile(null);
  }, []);

  const resetDraftOnly = () => {
    setDraft(null);
    setRows([]);
    setError422(null);
    setImportProfile(true);
  };

  const handleClose = useCallback(() => {
    if (busyAction !== null) return;
    resetAll();
    onClose();
  }, [busyAction, resetAll, onClose]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && busyAction === null) {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, busyAction, handleClose]);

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
              ? `Auto-saved ${savedItems.length} item(s) via ${res.provider_used}.`
              : "Profile saved, but no individual career entries were detected.",
        });
        resetAll();
        onClose();
        return;
      }

      setDraft(res.draft);
      setRows(res.draft.items.map((item) => ({ selected: true, item })));
      showToast({
        type: "success",
        message: `Extracted ${res.draft.items.length} draft item(s) via ${res.provider_used}. Review and save below.`,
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

  const handleImportSelected = async () => {
    if (!draft) return;
    const selectedItems = rows
      .filter((r) => r.selected && r.item.title.trim().length > 0)
      .map((r) => r.item);

    if (selectedItems.length === 0) {
      showToast({
        type: "error",
        message: "Select at least one extracted item to import.",
      });
      return;
    }

    setBusyAction("saving");
    try {
      const profilePayload: ProfileUpdatePayload | undefined = importProfile
        ? {
            ...(draft.profile.full_name
              ? { full_name: draft.profile.full_name }
              : {}),
            ...(draft.profile.email ? { email: draft.profile.email } : {}),
            ...(draft.profile.phone ? { phone: draft.profile.phone } : {}),
            ...(draft.profile.location
              ? { location: draft.profile.location }
              : {}),
            ...(draft.profile.linkedin_url
              ? { linkedin_url: draft.profile.linkedin_url }
              : {}),
            ...(draft.profile.github_url
              ? { github_url: draft.profile.github_url }
              : {}),
            ...(draft.profile.portfolio_url
              ? { portfolio_url: draft.profile.portfolio_url }
              : {}),
            ...(draft.profile.summary
              ? { summary: draft.profile.summary }
              : {}),
            ...(draft.profile.languages.length > 0
              ? { languages: draft.profile.languages }
              : {}),
          }
        : undefined;

      const res = await createMasterBankItems(
        {
          profile: profilePayload,
          items: selectedItems,
        },
        (msg) => showToast({ type: "error", message: msg })
      );

      dispatchMasterBankUpdated({ profile: res.profile, items: res.items });
      onImported(res.profile, res.items);
      showToast({
        type: "success",
        message: `Imported ${res.items.length} item(s) to your permanent Profile.`,
      });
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
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-border bg-elevated shadow-xl dark:border-white/10">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <p className="text-xs font-semibold text-accent dark:text-purple-300">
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
              <div className="flex items-center justify-between rounded-xl border border-border bg-canvas p-3.5">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={importProfile}
                    onChange={(e) => setImportProfile(e.target.checked)}
                    className="h-4 w-4 accent-accent"
                  />
                  <span>
                    Update Profile fields ({draft.profile.full_name || "No name"}
                    {draft.profile.email ? ` • ${draft.profile.email}` : ""})
                  </span>
                </label>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={resetDraftOnly}
                  className="text-xs font-semibold text-accent hover:underline dark:text-purple-300"
                >
                  Change Source
                </button>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-medium text-ink-muted">
                  Extracted Career Items ({rows.filter((r) => r.selected).length}{" "}
                  selected)
                </p>

                {rows.map((row, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border bg-surface p-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={row.selected}
                        onChange={() => toggleRow(idx)}
                        className="mt-1 h-4 w-4 accent-accent"
                      />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold uppercase text-accent dark:text-purple-300">
                            {row.item.item_type}
                          </span>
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
            {draft ? "Review & edit before saving" : "Choose 1-Click Save or Preview"}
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
              >
                {busyAction === "saving" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Import Selected
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => runIngestion(false)}
                  disabled={isBusy || !isSourceReady}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-4 py-2 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:hover:border-purple-400/50 dark:hover:text-purple-300"
                >
                  {busyAction === "preview" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-accent dark:text-purple-300" />
                  ) : (
                    <ListChecks className="h-3.5 w-3.5 text-accent dark:text-purple-300" />
                  )}
                  Preview Checklist
                </button>
                <button
                  type="button"
                  onClick={() => runIngestion(true)}
                  disabled={isBusy || !isSourceReady}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyAction === "auto" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  1-Click Auto-Save
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

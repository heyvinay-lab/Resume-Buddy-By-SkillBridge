"use client";

import { useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  Check,
  FileText,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ApiClientError,
  createMasterBankItems,
  parseResumePdf,
  type MasterBankItemInput,
  type ProfileUpdatePayload,
} from "@/lib/api/client";
import type { ParsedResumeDraft } from "@/lib/ai/schemas";
import type { MasterBankItem, Profile } from "@/types/resume";

interface PdfAutoFillModalProps {
  open: boolean;
  onClose: () => void;
  onSwitchToManual: () => void;
  onImported: (profile: Profile, items: MasterBankItem[]) => void;
}

interface DraftItemRow {
  selected: boolean;
  item: MasterBankItemInput;
}

export function PdfAutoFillModal({
  open,
  onClose,
  onSwitchToManual,
  onImported,
}: PdfAutoFillModalProps) {
  const { showToast } = useToast();
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [scannedError, setScannedError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ParsedResumeDraft | null>(null);
  const [importProfile, setImportProfile] = useState(true);
  const [rows, setRows] = useState<DraftItemRow[]>([]);

  if (!open) return null;

  const resetState = () => {
    setDraft(null);
    setRows([]);
    setScannedError(null);
    setImportProfile(true);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setScannedError(null);
    setParsing(true);
    try {
      const res = await parseResumePdf(file);
      setDraft(res.draft);
      setRows(res.draft.items.map((item) => ({ selected: true, item })));
      showToast({
        type: "success",
        message: `Extracted ${res.draft.items.length} draft item(s) using ${res.provider_used}.`,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 422) {
        setScannedError(err.message);
      } else {
        showToast({
          type: "error",
          message:
            err instanceof Error ? err.message : "Could not parse PDF file.",
        });
      }
    } finally {
      setParsing(false);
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

  const handleImport = async () => {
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

    setImporting(true);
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

      onImported(res.profile, res.items);
      showToast({
        type: "success",
        message: `Imported ${res.items.length} item(s) to your permanent Master Bank.`,
      });
      handleClose();
    } catch {
      // Handled via toast
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-accent">
              Text-Only PDF Ingestion
            </p>
            <h2 className="font-display text-lg font-bold text-ink">
              Auto-Fill Master Bank from PDF
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="rounded-xl border border-border bg-canvas p-3.5 text-xs leading-relaxed text-ink-muted">
            <strong className="text-ink">Text-selectable PDFs only</strong> (max
            5 MB). Images, screenshots, and scanned PDFs are rejected because
            zero-cost ingestion performs no OCR.
          </div>

          {scannedError ? (
            <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <p className="leading-relaxed font-medium">{scannedError}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onSwitchToManual();
                  }}
                  className="rounded-lg bg-amber-900 px-3 py-1.5 font-semibold text-white hover:bg-amber-950"
                >
                  Switch to Manual Entry
                </button>
                <button
                  type="button"
                  onClick={() => setScannedError(null)}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-950"
                >
                  Try Another PDF
                </button>
              </div>
            </div>
          ) : null}

          {!draft ? (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-canvas/60 px-6 py-10 text-center transition hover:border-accent/50 hover:bg-accent-soft/20">
              {parsing ? (
                <>
                  <Loader2 className="h-8 w-8 animate-spin text-accent" />
                  <p className="text-sm font-semibold text-ink">
                    Extracting text and structuring items...
                  </p>
                </>
              ) : (
                <>
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
                    <Upload className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Click to choose a text-selectable .pdf resume
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-ink-muted">
                      accept=&quot;.pdf,application/pdf&quot;
                    </p>
                  </div>
                </>
              )}
              <input
                type="file"
                accept=".pdf,application/pdf"
                disabled={parsing}
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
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
                  onClick={resetState}
                  className="font-mono text-[11px] text-accent hover:underline"
                >
                  Re-upload PDF
                </button>
              </div>

              <div className="space-y-2.5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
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
                          <span className="rounded bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-accent">
                            {row.item.item_type}
                          </span>
                          <input
                            type="text"
                            value={row.item.title}
                            onChange={(e) => updateRowTitle(idx, e.target.value)}
                            className="min-w-0 flex-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-ink focus:border-accent focus:outline-none"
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
                                className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-muted"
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

        <div className="flex items-center justify-between border-t border-border px-6 py-4">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-ink-muted">
            <FileText className="h-3.5 w-3.5" />
            Reviewed before saving
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
            >
              Cancel
            </button>
            {draft ? (
              <button
                type="button"
                onClick={handleImport}
                disabled={importing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
              >
                {importing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Import Selected
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

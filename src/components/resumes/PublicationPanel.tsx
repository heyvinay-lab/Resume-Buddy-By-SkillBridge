"use client";

import { Download, ExternalLink } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { useOptionalQueryClient } from "@/components/providers/QueryProvider";
import { syncPublicationCache } from "@/lib/query/cache-sync";
import { useToast } from "@/components/ui/ToastProvider";
import { ResumeRenderer } from "@/components/templates/ResumeRenderer";
import { apiFetch, fetchResumeById } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/query-keys";
import { CONTACT_OPTIONS, DEFAULT_PUBLICATION, projectPublication, type PublicationSummary } from "@/lib/resume/publication";
import { resolveEffectiveSpacingMode } from "@/lib/resume/spacing-preference";
import type { ResumeListItem, TailoredResume } from "@/types/resume";
import { inputClass, smallButton } from "./ResumeFields";

function isFullResume(
  resume: TailoredResume | ResumeListItem
): resume is TailoredResume {
  return Boolean((resume as TailoredResume).tailored_content);
}

export function PublicationPanel({
  resume,
  saved,
  onPublicationChange,
}: {
  resume: TailoredResume | ResumeListItem;
  saved: boolean;
  onPublicationChange?: (next: PublicationSummary | null) => void;
}) {
  const { showToast } = useToast();
  const queryClient = useOptionalQueryClient();
  const [data, setData] = useState<PublicationSummary | null>(null);
  const [fullResume, setFullResume] = useState<TailoredResume | null>(() =>
    isFullResume(resume) ? resume : null
  );
  const [settings, setSettings] = useState(DEFAULT_PUBLICATION);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState<"unpublish" | "rotate" | "revoke" | null>(null);
  const [manualCopyHint, setManualCopyHint] = useState(false);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const qrContainerRef = useRef<HTMLDivElement>(null);

  const path = `/api/resumes/${resume.id}/publication`;
  useEffect(() => {
    let active = true;
    const loader = queryClient
      ? queryClient.fetchQuery({
          queryKey: queryKeys.publishedLinks(resume.user_id, resume.id),
          queryFn: ({ signal }) =>
            apiFetch<{ publication: PublicationSummary | null }>(path, { signal }),
          staleTime: 30_000,
        })
      : apiFetch<{ publication: PublicationSummary | null }>(path);

    void loader
      .then(({ publication }) => {
        if (!active) return;
        setData(publication);
        setSettings(publication?.settings ?? DEFAULT_PUBLICATION);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load sharing.");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [path, queryClient, resume.id, resume.user_id]);

  const send = async (action: "publish" | "unpublish" | "rotate" | "revoke" | "settings") => {
    setBusy(true);
    setError("");
    try {
      const result = await apiFetch<{ publication: PublicationSummary | null }>(path, {
        method: "PUT",
        body: JSON.stringify({ action, settings }),
      });
      setData(result.publication);
      setSettings(result.publication?.settings ?? DEFAULT_PUBLICATION);
      setConfirm(null);
      setManualCopyHint(false);
      syncPublicationCache(queryClient, resume.user_id, resume.id, result);
      onPublicationChange?.(result.publication);
      showToast({
        type: "success",
        message:
          action === "publish"
            ? "Resume published."
            : action === "unpublish"
              ? "Resume unpublished."
              : action === "revoke"
                ? "Public link revoked."
                : "Sharing settings updated.",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update sharing.");
    } finally {
      setBusy(false);
    }
  };

  const url = data?.published ? new URL(`/r/${data.slug}`, window.location.origin).href : null;
  const effectiveFull = isFullResume(resume) ? resume : fullResume;
  const document = preview && effectiveFull ? projectPublication(effectiveFull, settings) : null;

  const togglePreview = () => {
    const next = !preview;
    setPreview(next);
    if (next && !effectiveFull) {
      const loader = queryClient
        ? queryClient.fetchQuery({
            queryKey: queryKeys.resume(resume.user_id, resume.id),
            queryFn: ({ signal }) => fetchResumeById(resume.id, undefined, signal),
            staleTime: 60_000,
          })
        : fetchResumeById(resume.id);
      void loader
        .then((res) => setFullResume(res.resume))
        .catch((err) =>
          setError(err instanceof Error ? err.message : "Could not load resume preview.")
        );
    }
  };
  const settingsOnly = data?.settings.mode === settings.mode;
  const copy = async () => {
    if (!url) return;
    setManualCopyHint(false);
    try {
      await navigator.clipboard.writeText(url);
      showToast({ type: "success", message: "Link copied" });
    } catch {
      setManualCopyHint(true);
      setError("Could not copy the link. You can copy it manually.");
      linkInputRef.current?.focus();
      linkInputRef.current?.select();
    }
  };

  const downloadQr = () => {
    const svg = qrContainerRef.current?.querySelector("svg");
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = objectUrl;
    link.download = `${(resume.title || "resume").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-qr.svg`;
    link.click();
    URL.revokeObjectURL(objectUrl);
  };

  return (
    <div className="grid gap-4">
      <p className="text-sm leading-6 text-ink-muted">
        {data?.published ? "Anyone with your link can view the published resume." : "This resume is private."}
        {" "}Review the preview before publishing. Contact details typed into summaries or other fields remain part of the resume.
      </p>

      <div className="grid gap-1.5 text-sm font-medium">
        <span>Published version</span>
        <div className="grid grid-cols-2 rounded-xl border border-border bg-canvas p-1 dark:border-white/10 dark:bg-[#0B0B0F]" role="group" aria-label="Published version mode">
          {(["fixed", "live"] as const).map((modeValue) => {
            const active = settings.mode === modeValue;
            return (
              <button
                key={modeValue}
                type="button"
                disabled={busy}
                aria-pressed={active}
                onClick={() => setSettings({ ...settings, mode: modeValue })}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-surface text-accent shadow-2xs ring-1 ring-border/70 dark:bg-elevated dark:text-emerald-300 dark:ring-white/10"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {modeValue === "fixed" ? "Fixed version" : "Live version"}
              </button>
            );
          })}
        </div>
      </div>

      <fieldset className="grid grid-cols-2 gap-2 text-sm">
        <legend className="mb-2 font-semibold">Visible contact details</legend>
        {CONTACT_OPTIONS.map(([key, name]) => (
          <label key={key} className="flex min-h-8 items-center gap-2">
            <input
              type="checkbox"
              className="h-4 w-4 accent-accent"
              disabled={busy}
              checked={settings.contacts.includes(key)}
              onChange={(event) => setSettings({
                ...settings,
                contacts: event.target.checked
                  ? [...settings.contacts, key]
                  : settings.contacts.filter((entry) => entry !== key),
              })}
            />
            <span>{name}</span>
          </label>
        ))}
      </fieldset>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-accent" disabled={busy} checked={settings.pdf} onChange={(event) => setSettings({ ...settings, pdf: event.target.checked })} />
        <span>Enable Save as PDF</span>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-accent" disabled={busy} checked={settings.index} onChange={(event) => setSettings({ ...settings, index: event.target.checked })} />
        <span>Allow search engine indexing</span>
      </label>

      <div className="flex flex-wrap gap-2">
        <button type="button" className={smallButton} onClick={togglePreview}>{preview ? "Hide preview" : "Preview current draft"}</button>
        <button type="button" className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-ink transition hover:bg-primary-hover disabled:opacity-50" disabled={busy || !saved}
          onClick={() => send("publish")}>{data?.published ? "Publish latest version" : "Publish resume"}</button>
        {data?.published && settingsOnly && <button type="button" className={smallButton} disabled={busy} onClick={() => send("settings")}>Save settings</button>}
      </div>

      {!saved && <p role="status" className="text-sm text-ink-muted">Save your draft before publishing.</p>}
      {document && (
        <ResumeRenderer
          templateId={document.template_id}
          spacingMode={resolveEffectiveSpacingMode(
            document.spacing_mode,
            document.tailored_content.layout
          )}
          content={document.tailored_content}
          interactiveLinks={false}
        />
      )}

      {url && (
        <>
          <label className="grid gap-1 text-sm font-medium">
            Public link
            <input
              ref={linkInputRef}
              className={inputClass}
              value={url}
              readOnly
              onFocus={(event) => event.target.select()}
            />
          </label>
          {manualCopyHint && (
            <p className="text-xs text-ink-muted">
              Select the highlighted public link above and press Ctrl+C (or Cmd+C) to copy.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={smallButton} onClick={copy}>Copy Link</button>
            <a href={url} target="_blank" rel="noopener noreferrer" className={smallButton}>
              Open published resume <ExternalLink aria-hidden="true" className="size-4" />
            </a>
            <button type="button" className={smallButton} disabled={busy} onClick={() => setConfirm("unpublish")}>
              Unpublish
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div ref={qrContainerRef} className="justify-self-start rounded-xl border border-border bg-white p-2.5 dark:border-white/10">
              <QRCodeSVG value={url} title="Public resume link QR code" size={112} />
            </div>
            <button type="button" className={smallButton} onClick={downloadQr}>
              <Download aria-hidden="true" className="size-4" />Download QR
            </button>
          </div>
        </>
      )}

      {data && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={smallButton} disabled={busy} onClick={() => setConfirm("rotate")}>Regenerate link</button>
          <button type="button" className={smallButton} disabled={busy} onClick={() => setConfirm("revoke")}>Revoke link</button>
        </div>
      )}

      {confirm && (
        <div className="rounded-xl border border-border bg-canvas p-3 text-sm dark:border-white/10 dark:bg-[#0B0B0F]" role="alert">
          <p className="font-semibold text-ink">
            {confirm === "unpublish"
              ? "Unpublish this resume?"
              : confirm === "rotate"
                ? "Generate a new public link?"
                : "Permanently revoke this public link?"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            {confirm === "unpublish"
              ? "Anyone with this link will no longer be able to open your resume. Your saved resume will remain available in My Resumes."
              : "The current link will stop working immediately."}
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy} className={smallButton} onClick={() => setConfirm(null)}>Cancel</button>
            <button
              type="button"
              disabled={busy}
              className="inline-flex min-h-9 items-center rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
              onClick={() => send(confirm)}
            >
              {confirm === "unpublish"
                ? busy
                  ? "Unpublishing…"
                  : "Unpublish"
                : confirm === "rotate"
                  ? "Confirm regeneration"
                  : "Confirm revocation"}
            </button>
          </div>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    </div>
  );
}

"use client";

import { ExternalLink } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { ResumeRenderer } from "@/components/templates/ResumeRenderer";
import { apiFetch } from "@/lib/api/client";
import { CONTACT_OPTIONS, DEFAULT_PUBLICATION, projectPublication, type PublicationSettings, type PublicationSummary } from "@/lib/resume/publication";
import type { TailoredResume } from "@/types/resume";
import { inputClass, smallButton } from "./ResumeFields";

export function PublicationPanel({ resume, saved }: { resume: TailoredResume; saved: boolean }) {
  const { isGuest } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<PublicationSummary | null>(null);
  const [settings, setSettings] = useState(DEFAULT_PUBLICATION);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState<"rotate" | "revoke" | null>(null);

  const path = `/api/resumes/${resume.id}/publication`;
  useEffect(() => {
    if (isGuest) return;
    let active = true;
    void apiFetch<{ publication: PublicationSummary | null }>(path).then(({ publication }) => {
      if (!active) return;
      setData(publication);
      setSettings(publication?.settings ?? DEFAULT_PUBLICATION);
    }).catch((err) => {
      if (active) setError(err.message);
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, [isGuest, path]);

  const send = async (action: "publish" | "unpublish" | "rotate" | "revoke" | "settings") => {
    setBusy(true);
    setError("");
    try {
      const result = await apiFetch<{ publication: PublicationSummary | null }>(path, { method: "PUT", body: JSON.stringify({ action, settings }) });
      setData(result.publication);
      setSettings(result.publication?.settings ?? DEFAULT_PUBLICATION);
      setConfirm(null);
      showToast({ type: "success", message: action === "publish" ? "Resume published." : "Sharing settings updated." });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update sharing.");
    } finally {
      setBusy(false);
    }
  };

  if (isGuest) return <p className="text-sm leading-6 text-ink-muted">Use the guest banner to link Google or email and publish this resume.</p>;

  const url = data?.published ? new URL(`/r/${data.slug}`, window.location.origin).href : null;
  const document = preview ? projectPublication(resume, settings) : null;
  const settingsOnly = data?.settings.mode === settings.mode;
  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      showToast({ type: "success", message: "Public link copied." });
    } catch {
      setError("Select the link below and copy it.");
    }
  };

  return <div className="grid gap-4">
    <p className="text-sm leading-6 text-ink-muted">
      {data?.published ? "Anyone with your link can view the published resume." : "This resume is private."}
      {" "}Review the preview before publishing. Contact details typed into summaries or other fields remain part of the resume.
    </p>
    <label className="grid gap-1 text-sm font-medium">Published version
      <select className={inputClass} value={settings.mode} disabled={busy} onChange={(event) => setSettings({ ...settings, mode: event.target.value as PublicationSettings["mode"] })}>
        <option value="fixed">Fixed version</option><option value="live">Live updates</option>
      </select>
    </label>
    <fieldset className="grid grid-cols-2 gap-2 text-sm">
      <legend className="mb-2 font-semibold">Visible contact details</legend>
      {CONTACT_OPTIONS.map(([key, name]) => <label key={key} className="flex min-h-8 items-center gap-2">
        <input type="checkbox" disabled={busy} checked={settings.contacts.includes(key)} onChange={(event) => setSettings({
          ...settings, contacts: event.target.checked ? [...settings.contacts, key] : settings.contacts.filter((entry) => entry !== key),
        })} />{name}
      </label>)}
    </fieldset>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={busy} checked={settings.pdf} onChange={(event) => setSettings({ ...settings, pdf: event.target.checked })} />Enable Save as PDF</label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={busy} checked={settings.index} onChange={(event) => setSettings({ ...settings, index: event.target.checked })} />Allow search engine indexing</label>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={smallButton} onClick={() => setPreview(!preview)}>{preview ? "Hide preview" : "Preview current draft"}</button>
      <button type="button" className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy || !saved}
        onClick={() => send("publish")}>{data?.published ? "Publish latest version" : "Publish resume"}</button>
      {data?.published && settingsOnly && <button type="button" className={smallButton} disabled={busy} onClick={() => send("settings")}>Save settings</button>}
    </div>
    {!saved && <p role="status" className="text-sm text-ink-muted">Save your draft before publishing.</p>}
    {document && <ResumeRenderer templateId={document.template_id} spacingMode={document.spacing_mode} content={document.tailored_content} interactiveLinks={false} />}
    {url && <>
      <label className="grid gap-1 text-sm font-medium">Public link<input className={inputClass} value={url} readOnly onFocus={(event) => event.target.select()} /></label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={smallButton} onClick={copy}>Copy link</button>
        <a href={url} target="_blank" rel="noreferrer" className={smallButton}>Open public resume <ExternalLink className="size-4" /></a>
        <button type="button" className={smallButton} disabled={busy} onClick={() => send("unpublish")}>Unpublish</button>
      </div>
      <div className="justify-self-start rounded-lg bg-white p-2"><QRCodeSVG value={url} title="Public resume link QR code" size={112} /></div>
    </>}
    {data && <div className="flex flex-wrap gap-2">
      <button type="button" className={smallButton} disabled={busy} onClick={() => setConfirm("rotate")}>Regenerate link</button>
      <button type="button" className={smallButton} disabled={busy} onClick={() => setConfirm("revoke")}>Revoke link</button>
    </div>}
    {confirm && <div className="rounded-lg border border-border bg-canvas p-3 text-sm" role="alert">
      <p>The current link will stop working immediately.</p>
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={busy} className={smallButton} onClick={() => setConfirm(null)}>Cancel</button>
        <button type="button" disabled={busy} className={smallButton} onClick={() => send(confirm)}>Confirm {confirm === "rotate" ? "regeneration" : "revocation"}</button>
      </div>
    </div>}
    {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
  </div>;
}

"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { inputClass, smallButton } from "@/components/resumes/ResumeFields";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch } from "@/lib/api/client";
import { authMessage, confirmCurrentSignIn } from "@/lib/firebase/client";

export default function SettingsPage() {
  const { user, isGuest, logout } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const supportsEmail = user?.providerData.some((provider) => provider.providerId === "password");
  const supportsGoogle = user?.providerData.some((provider) => provider.providerId === "google.com");

  async function erase(usePassword: boolean) {
    setError("");
    setBusy(true);
    try {
      if (!isGuest) await confirmCurrentSignIn(usePassword ? password : undefined);
      const result = await apiFetch<{ status: string }>("/api/account", {
        method: "DELETE", body: JSON.stringify({ confirmation }),
      });
      await logout().catch(() => {});
      showToast({ type: "success", message: result.status === "deleted" ? "Account deleted." : "Workspace data deleted. Sign-in cleanup is pending." });
      router.replace("/");
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return <AppShell title="Account Settings" subtitle="Manage the account linked to your workspace.">
    <div className="workspace-enter max-w-2xl space-y-4">
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-2xs">
        <h2 className="font-display font-bold">Sign-in</h2>
        <p className="mt-2 text-sm text-ink-muted">{isGuest ? "Guest workspace" : user?.email || "Permanent account"}</p>
        {isGuest && <p className="mt-2 text-sm text-ink-muted">Link Google or email from the guest banner to keep access across devices.</p>}
      </section>
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-2xs">
        <h2 className="font-display font-bold">Delete workspace and account</h2>
        <p className="mt-2 text-sm leading-6 text-ink-muted">Delete your resumes and career profile. All published links will be revoked immediately.</p>
        <button type="button" className="mt-4 min-h-10 rounded-lg bg-red-700 px-3 text-sm font-semibold text-white"
          onClick={() => { setConfirmation(""); setPassword(""); setError(""); dialog.current?.showModal(); }}>Delete account</button>
      </section>
    </div>
    <dialog ref={dialog} aria-labelledby="delete-account-heading" onCancel={(event) => { if (busy) event.preventDefault(); }}
      className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-3xl border border-border bg-surface p-6 text-ink shadow-xl backdrop:bg-black/45">
      <h2 id="delete-account-heading" className="text-xl font-semibold">Permanently delete your account?</h2>
      <p className="mt-2 text-sm leading-6 text-ink-muted">Type DELETE to confirm. This removes your resumes, career profile, and published links.</p>
      <label className="mt-4 grid gap-1 text-sm font-medium">Confirmation
        <input className={inputClass} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" />
      </label>
      {supportsEmail && <label className="mt-3 grid gap-1 text-sm font-medium">Confirm your password
        <input className={inputClass} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>}
      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={smallButton} disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
        {(supportsEmail || isGuest) && <button type="button" className={smallButton} disabled={busy || confirmation !== "DELETE" || (supportsEmail && !password)}
          onClick={() => void erase(Boolean(supportsEmail))}>{busy ? "Deleting…" : "Delete permanently"}</button>}
        {supportsGoogle && <button type="button" className={smallButton} disabled={busy || confirmation !== "DELETE"}
          onClick={() => void erase(false)}>Confirm with Google and delete</button>}
      </div>
    </dialog>
  </AppShell>;
}

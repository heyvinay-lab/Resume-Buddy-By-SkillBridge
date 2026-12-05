"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Loader2, Mail, ShieldCheck, X } from "lucide-react";
import { authMessage } from "@/lib/firebase/client";
import { useAuth } from "@/components/auth/AuthProvider";
import { GoogleIcon } from "@/components/ui/GoogleIcon";
import { useToast } from "@/components/ui/ToastProvider";

export function GuestUpgradeBanner() {
  const { isGuest, linkGoogle, linkEmail } = useAuth();
  const { showToast } = useToast();

  const [showEmailModal, setShowEmailModal] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    if (showEmailModal && !dialog.current?.open) dialog.current?.showModal();
  }, [showEmailModal]);

  if (!isGuest || dismissed) {
    return null;
  }

  const handleLinkGoogle = async () => {
    setBusy("google");
    try {
      await linkGoogle();
      showToast({
        type: "success",
        message: "Guest account linked to Google. Your data is preserved!",
      });
    } catch (err) {
      showToast({
        type: "error",
        message: authMessage(err),
      });
    } finally {
      setBusy(null);
    }
  };

  const handleLinkEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      showToast({
        type: "error",
        message: "Enter a valid email and password (6+ characters).",
      });
      return;
    }

    setBusy("email");
    try {
      await linkEmail(email.trim(), password);
      showToast({
        type: "success",
        message: "Guest account upgraded with Email login!",
      });
      setShowEmailModal(false);
    } catch (err) {
      showToast({
        type: "error",
        message: authMessage(err),
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="border-b border-amber-200 bg-amber-50/90 px-4 py-2.5 text-amber-950 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200 print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <ShieldCheck className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <span>
              <strong>Guest mode active.</strong> Link Google or Email anytime to
              keep your profile and tailored resumes across devices without
              losing data.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLinkGoogle}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-500/30 dark:bg-[#1B1B24] dark:text-amber-200 dark:hover:bg-amber-500/20"
            >
              {busy === "google" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <GoogleIcon className="h-3.5 w-3.5" />
              )}
              Link Google
            </button>
            <button
              type="button"
              onClick={() => setShowEmailModal(true)}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-500/30 dark:bg-[#1B1B24] dark:text-amber-200 dark:hover:bg-amber-500/20"
            >
              <Mail className="h-3.5 w-3.5" />
              Link Email
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss guest banner"
              className="rounded p-1 text-amber-800/70 hover:bg-amber-200/50 hover:text-amber-950 dark:text-amber-300/75 dark:hover:bg-amber-500/20 dark:hover:text-amber-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {showEmailModal ? (
        <dialog ref={dialog} aria-labelledby={`${id}-heading`} onClose={() => setShowEmailModal(false)}
          onCancel={(event) => { if (busy) event.preventDefault(); }}
          className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl border border-border bg-elevated p-6 text-ink shadow-xl backdrop:bg-black/50 print:hidden">
            <div className="mb-4 flex items-center justify-between">
              <h3 id={`${id}-heading`} className="font-display text-lg font-bold text-ink">
                Upgrade Guest Account
              </h3>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label="Close guest upgrade"
                className="rounded-lg p-1 text-ink-muted hover:bg-canvas hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-ink-muted">
              If you already have an account with this email, your guest data is transferred. Linking a new email keeps your saved profile and
              all tailored resumes.
            </p>
            <form onSubmit={handleLinkEmail} className="space-y-3">
              <div>
                <label htmlFor={`${id}-email`} className="mb-1 block text-xs font-medium text-ink-muted">
                  Email
                </label>
                <input
                  id={`${id}-email`}
                  autoComplete="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
              </div>
              <div>
                <label htmlFor={`${id}-password`} className="mb-1 block text-xs font-medium text-ink-muted">
                  Password
                </label>
                <input
                  id={`${id}-password`}
                  autoComplete="current-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => dialog.current?.close()}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy === "email"}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
                >
                  {busy === "email" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : null}
                  Link email and password
                </button>
              </div>
            </form>
        </dialog>
      ) : null}
    </>
  );
}

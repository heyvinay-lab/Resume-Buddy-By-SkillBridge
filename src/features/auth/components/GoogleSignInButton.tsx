"use client";

import { Loader2 } from "lucide-react";
import { GoogleIcon } from "@/components/ui/GoogleIcon";

interface GoogleSignInButtonProps {
  disabled: boolean;
  busy: boolean;
  oneTapBusy?: boolean;
  onClick: () => void;
}

export function GoogleSignInButton({
  disabled,
  busy,
  oneTapBusy = false,
  onClick,
}: GoogleSignInButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-busy={busy || oneTapBusy}
      className="inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-[13px] border border-border bg-white px-4 py-3 text-[15px] font-medium text-slate-900 shadow-2xs transition-[background-color,border-color,transform] duration-150 hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55 dark:border-white/[0.14] dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
    >
      {busy || oneTapBusy ? (
        <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-emerald-700" />
      ) : (
        <GoogleIcon className="h-4 w-4 shrink-0" />
      )}
      <span>
        {oneTapBusy
          ? "Signing in with Google..."
          : busy
            ? "Connecting to Google..."
            : "Continue with Google"}
      </span>
    </button>
  );
}

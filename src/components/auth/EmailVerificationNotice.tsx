"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { MailWarning, X } from "lucide-react";
import { useOptionalAuth } from "@/components/auth/AuthProvider";
import { EmailVerificationControl } from "@/components/settings/EmailVerificationControl";
import {
  dismissVerificationNotice,
  isVerificationNoticeDismissed,
  maskEmailAddress,
  needsEmailVerification,
} from "@/lib/auth/email-verification";

const emptySubscribe = () => () => {};

/**
 * Non-blocking, dismissible email verification reminder for unverified email/password
 * accounts across workspace routes. Renders nothing for verified users, Google accounts,
 * signed-out visitors, or on /settings (where AccountIdentityCard shows the full control).
 */
export function EmailVerificationNotice() {
  const pathname = usePathname();
  const auth = useOptionalAuth();
  const user = auth?.user ?? null;
  const uid = user?.uid ?? null;
  const [dismissedForUid, setDismissedForUid] = useState<string | null>(null);
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!hydrated || !auth || !user || !user.email || pathname === "/settings") {
    return null;
  }

  const show = needsEmailVerification({
    email: user.email,
    emailVerified: Boolean(user.emailVerified),
    isAnonymous: Boolean(user.isAnonymous),
  });
  if (!show || dismissedForUid === uid || isVerificationNoticeDismissed(uid)) {
    return null;
  }

  const handleDismiss = () => {
    dismissVerificationNotice(uid);
    setDismissedForUid(uid);
  };

  return (
    <aside
      role="status"
      aria-label="Email verification reminder"
      className="fixed right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-40 rounded-2xl border border-amber-500/35 bg-surface p-4 shadow-[var(--shadow-dropdown)] sm:left-auto sm:right-5 sm:bottom-5 sm:w-[24rem] dark:border-amber-400/30 dark:bg-elevated print:hidden"
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <MailWarning
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-warning"
          />
          <h2 className="text-xs font-semibold text-ink">
            Verify your email address
          </h2>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss email verification reminder"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:hover:bg-white/[0.06]"
        >
          <X aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      </div>

      <EmailVerificationControl
        uid={uid}
        email={user.email}
        displayEmail={maskEmailAddress(user.email)}
        compact
        onSendVerification={auth.sendVerificationEmail}
        onRefreshVerification={auth.refreshEmailVerification}
      />

      <div className="mt-2.5 border-t border-border/70 pt-2 dark:border-white/[0.08]">
        <Link
          href="/settings"
          className="text-[11px] font-semibold text-ink-muted underline-offset-4 hover:text-ink hover:underline"
        >
          Manage in Account Settings
        </Link>
      </div>
    </aside>
  );
}

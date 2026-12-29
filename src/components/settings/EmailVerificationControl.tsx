"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, MailCheck, RefreshCw } from "lucide-react";
import {
  clearVerificationEmailCooldown,
  EMAIL_VERIFICATION_COOLDOWN_SECONDS,
  getRemainingVerificationCooldown,
  recordVerificationEmailSent,
} from "@/lib/auth/email-verification";
import { authMessage } from "@/lib/firebase/config";

const AUTO_REFRESH_MIN_INTERVAL_MS = 15_000;

export interface EmailVerificationControlProps {
  uid: string | null | undefined;
  email: string;
  displayEmail?: string;
  compact?: boolean;
  onSendVerification: () => Promise<{ alreadyVerified: boolean; stale?: boolean }>;
  onRefreshVerification: () => Promise<boolean | null>;
  onVerified?: () => void;
}

export function EmailVerificationControl({
  uid,
  email,
  displayEmail,
  compact = false,
  onSendVerification,
  onRefreshVerification,
  onVerified,
}: EmailVerificationControlProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [localSentAt, setLocalSentAt] = useState<number | null>(null);
  const [cleared, setCleared] = useState(false);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(() =>
    getRemainingVerificationCooldown(uid) > 0
      ? "Verification email sent. Check your inbox and spam folder."
      : null
  );
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const activeUidRef = useRef<string | null | undefined>(uid);
  const refreshInFlightRef = useRef(false);
  const sendInFlightRef = useRef(false);
  const wasHiddenRef = useRef(false);
  const lastAutoRefreshAtRef = useRef(0);
  const onVerifiedRef = useRef(onVerified);
  const onRefreshRef = useRef(onRefreshVerification);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    activeUidRef.current = uid;
    onVerifiedRef.current = onVerified;
    onRefreshRef.current = onRefreshVerification;
  }, [uid, onVerified, onRefreshVerification]);

  const storedCooldown = cleared ? 0 : getRemainingVerificationCooldown(uid, nowMs);
  const localCooldown =
    !cleared && localSentAt !== null
      ? Math.max(
          0,
          Math.ceil(
            (EMAIL_VERIFICATION_COOLDOWN_SECONDS * 1000 - (nowMs - localSentAt)) /
              1000
          )
        )
      : 0;
  const cooldown = Math.max(storedCooldown, localCooldown);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const runRefresh = useCallback(
    async (origin: "manual" | "visibility") => {
      if (refreshInFlightRef.current || sendInFlightRef.current || !uid) return;
      if (origin === "visibility") {
        const now = Date.now();
        if (now - lastAutoRefreshAtRef.current < AUTO_REFRESH_MIN_INTERVAL_MS) {
          return;
        }
        lastAutoRefreshAtRef.current = now;
      }

      const startUid = uid;
      refreshInFlightRef.current = true;
      if (origin === "manual") {
        setError(null);
        setNotice(null);
        setRefreshing(true);
      }
      try {
        const verified = await onRefreshRef.current();
        if (!mountedRef.current || activeUidRef.current !== startUid || verified === null) {
          return;
        }
        if (verified) {
          clearVerificationEmailCooldown(startUid);
          setCleared(true);
          setLocalSentAt(null);
          setNotice("Email verified.");
          onVerifiedRef.current?.();
        } else if (origin === "manual") {
          setNotice(
            "Not verified yet. Click the link sent to your email, then refresh again."
          );
        }
      } catch (err) {
        if (
          origin === "manual" &&
          mountedRef.current &&
          activeUidRef.current === startUid
        ) {
          setError(
            authMessage(
              err,
              "Could not check verification status right now. Please try again."
            )
          );
        }
      } finally {
        refreshInFlightRef.current = false;
        if (origin === "manual" && mountedRef.current && activeUidRef.current === startUid) {
          setRefreshing(false);
        }
      }
    },
    [uid]
  );

  // Refresh once when an unverified user returns to the visible tab/window after opening their email.
  // Tracks hidden/blur transitions to avoid duplicate triggers from visibilitychange + focus pairs.
  useEffect(() => {
    if (!uid || typeof document === "undefined" || typeof window === "undefined") {
      return;
    }

    const triggerIfReturned = () => {
      if (document.visibilityState !== "visible" || !wasHiddenRef.current) {
        return;
      }
      wasHiddenRef.current = false;
      void runRefresh("visibility");
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        wasHiddenRef.current = true;
      } else {
        triggerIfReturned();
      }
    };

    const handleBlur = () => {
      wasHiddenRef.current = true;
    };

    const handleFocus = () => {
      triggerIfReturned();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
    };
  }, [uid, runRefresh]);

  const handleResend = async () => {
    if (sendInFlightRef.current || refreshInFlightRef.current || cooldown > 0 || !uid) {
      return;
    }
    const startUid = uid;
    sendInFlightRef.current = true;
    setError(null);
    setNotice(null);
    setSending(true);
    try {
      const result = await onSendVerification();
      if (!mountedRef.current || activeUidRef.current !== startUid || result.stale) {
        return;
      }
      if (result.alreadyVerified) {
        clearVerificationEmailCooldown(startUid);
        setCleared(true);
        setLocalSentAt(null);
        setNotice("Your email address is already verified.");
        onVerifiedRef.current?.();
        return;
      }
      const sentAt = Date.now();
      recordVerificationEmailSent(startUid, sentAt);
      setCleared(false);
      setNowMs(sentAt);
      setLocalSentAt(sentAt);
      setNotice("Verification email sent. Check your inbox and spam folder.");
    } catch (err) {
      if (mountedRef.current && activeUidRef.current === startUid) {
        setError(
          authMessage(
            err,
            "Could not send verification email right now. Please try again."
          )
        );
      }
    } finally {
      sendInFlightRef.current = false;
      if (mountedRef.current && activeUidRef.current === startUid) {
        setSending(false);
      }
    }
  };

  const shownEmail = displayEmail ?? email;

  return (
    <div
      className={
        compact
          ? "space-y-2.5"
          : "mt-4 rounded-xl border border-amber-500/30 bg-amber-500/8 p-3.5 dark:border-amber-400/25 dark:bg-amber-400/10"
      }
    >
      <p className="text-xs leading-relaxed text-ink-muted">
        Verify <span className="font-medium text-ink break-all">{shownEmail}</span> to
        confirm account ownership and keep recovery reliable. You can keep using
        Resume Buddy while verifying.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleResend()}
          disabled={sending || refreshing || cooldown > 0}
          className="inline-flex min-h-10 sm:min-h-9 items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-semibold text-ink shadow-2xs transition-colors hover:border-accent/45 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-55 dark:border-white/[0.12] dark:bg-white/[0.06] dark:hover:text-emerald-300"
        >
          {sending ? (
            <>
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
              <span>Sending…</span>
            </>
          ) : cooldown > 0 ? (
            <>
              <MailCheck aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
              <span className="tabular-nums">Resend in {cooldown}s</span>
            </>
          ) : (
            <>
              <MailCheck aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
              <span>Resend verification email</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => void runRefresh("manual")}
          disabled={refreshing || sending}
          className="inline-flex min-h-10 sm:min-h-9 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold text-accent transition-colors hover:bg-accent-soft/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-55 dark:text-emerald-300 dark:hover:bg-emerald-500/15"
        >
          {refreshing ? (
            <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
          )}
          <span>{refreshing ? "Checking…" : "Refresh status"}</span>
        </button>
      </div>

      {notice ? (
        <p
          role="status"
          aria-live="polite"
          className="mt-2.5 text-xs font-medium text-ink"
        >
          {notice}
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="mt-2.5 text-xs font-medium text-red-700 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

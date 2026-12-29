"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User } from "firebase/auth";
import { useOptionalQueryClient } from "@/components/providers/QueryProvider";
import { clearOnboardingSummaryCache } from "@/lib/api/client";
import {
  activateOrReadLocalSessionFence,
  broadcastLocalSessionEvent,
  getActiveLocalSessionFence,
  invalidateLocalSessionInMemory,
  terminateLocalSessionAndClearDrafts,
} from "@/lib/resume/local-drafts";
import {
  clearAllLocalProfileDrafts,
  clearUserLocalProfileDraft,
} from "@/lib/master-bank/local-profile-drafts";
import {
  clearAllOnboardingDrafts,
  clearUserOnboardingDraft,
} from "@/features/onboarding/services/onboardingPersistence";
import {
  clearVerificationEmailCooldown,
  clearVerificationNoticeDismissal,
} from "@/lib/auth/email-verification";
import { SETTINGS_RETURN_STORAGE_KEY } from "@/lib/auth/return-path";
import { isFirebaseClientConfigured } from "@/lib/firebase/config";
import {
  cancelGoogleOneTapPrompt,
  clearOneTapCooldown,
  disableGoogleOneTapAutoSelect,
  ONE_TAP_SIGNOUT_COOLDOWN_MS,
  setOneTapCooldown,
} from "@/lib/auth/one-tap";
import { readAuthHint, writeAuthHint } from "@/lib/auth/session-hint";
import { markPerf, PERF_MARKS } from "@/lib/perf/user-timing";

type FirebaseClientModule = typeof import("@/lib/firebase/client");

let firebaseClientPromise: Promise<FirebaseClientModule> | null = null;
function loadFirebaseClient(): Promise<FirebaseClientModule> {
  if (!firebaseClientPromise) {
    firebaseClientPromise = import("@/lib/firebase/client");
  }
  return firebaseClientPromise;
}

function isPublicDeferredAuthPath(pathname: string | null): boolean {
  if (!pathname) return false;
  if (
    pathname === "/" ||
    pathname === "/help" ||
    pathname === "/preview" ||
    pathname === "/templates" ||
    pathname === "/about" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname === "/contact"
  ) {
    return true;
  }
  return pathname.startsWith("/r/");
}

export interface AuthContextValue {
  user: User | null;
  authRevision: number;
  loading: boolean;
  isConfigured: boolean;
  signInGoogle: () => Promise<void>;
  signInGoogleCredential: (idToken: string, rawNonce?: string) => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  sendVerificationEmail: () => Promise<{ alreadyVerified: boolean; stale?: boolean }>;
  refreshEmailVerification: () => Promise<boolean | null>;
  linkPassword: (newPassword: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  getToken: (forceRefresh?: boolean) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isConfigured = isFirebaseClientConfigured();
  const queryClient = useOptionalQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [authRevision, setAuthRevision] = useState(0);
  const [resolvedOnce, setResolvedOnce] = useState(false);
  const [loading, setLoading] = useState<boolean>(
    () => isConfigured && !isPublicDeferredAuthPath(pathname)
  );
  const prevUidRef = useRef<string | null>(null);
  const prevEmailVerifiedRef = useRef<boolean | null>(null);
  const authSessionEpochRef = useRef(0);
  const logoutInFlightRef = useRef<Promise<void> | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);
  const subscribingRef = useRef(false);

  const wipeUserSessionState = useCallback(
    async (
      oldUid: string | null,
      options?: { clearAll?: boolean; expectedGeneration?: number; reactivate?: boolean }
    ) => {
      clearOnboardingSummaryCache(oldUid ?? undefined);
      if (queryClient) {
        await queryClient.cancelQueries().catch(() => {});
        queryClient.clear();
      }
      const terminateResult = await terminateLocalSessionAndClearDrafts({
        uid: oldUid ?? undefined,
        clearAll: Boolean(options?.clearAll || !oldUid),
        expectedGeneration: options?.expectedGeneration,
        reactivate: Boolean(options?.reactivate),
      }).catch(() => ({
        ok: false as const,
        reason: "error" as const,
        skippedNewerSession: false,
      }));

      if (!terminateResult.ok && !terminateResult.skippedNewerSession) {
        console.warn("[AuthProvider] Local session draft cleanup did not complete cleanly.", {
          reason: terminateResult.reason ?? "error",
        });
      }

      if (oldUid && !options?.clearAll) {
        await Promise.all([
          clearUserLocalProfileDraft(oldUid).catch(() => {}),
          clearUserOnboardingDraft(oldUid).catch(() => {}),
        ]);
      } else {
        await Promise.all([
          clearAllLocalProfileDrafts().catch(() => {}),
          clearAllOnboardingDrafts().catch(() => {}),
        ]);
      }
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.removeItem(SETTINGS_RETURN_STORAGE_KEY);
        } catch {
          // Ignore storage access errors.
        }
      }
      return terminateResult;
    },
    [queryClient]
  );

  const ensureFirebaseSubscribed = useCallback(() => {
    if (!isConfigured || unsubscribeRef.current || subscribingRef.current) {
      return;
    }
    subscribingRef.current = true;
    markPerf(PERF_MARKS.authResolutionStart, { once: true });

    void loadFirebaseClient()
      .then((fb) => {
        if (!mountedRef.current || unsubscribeRef.current) return;
        unsubscribeRef.current = fb.subscribeToAuthState((nextUser) => {
          void (async () => {
            markPerf(PERF_MARKS.authResolutionComplete, { once: true });
            if (nextUser && !nextUser.isAnonymous) {
              markPerf(PERF_MARKS.userIdentityAvailable, { once: true });
            }
            if (nextUser?.isAnonymous) {
              const prevUid = prevUidRef.current;
              const prevGen = getActiveLocalSessionFence()?.generation;
              prevUidRef.current = null;
              authSessionEpochRef.current += 1;
              invalidateLocalSessionInMemory(prevGen);
              if (prevUid) {
                await wipeUserSessionState(prevUid, { expectedGeneration: prevGen });
              }
              if (!mountedRef.current) return;
              setUser(null);
              setAuthRevision((r) => r + 1);
              setResolvedOnce(true);
              setLoading(false);
              writeAuthHint(false);
              void fb.signOutFirebase().catch(() => {});
              return;
            }

            const prevUid = prevUidRef.current;
            const nextUid = nextUser?.uid ?? null;
            if (prevUid !== nextUid) {
              authSessionEpochRef.current += 1;
            }
            if (prevUid && prevUid !== nextUid) {
              const prevGen = getActiveLocalSessionFence()?.generation;
              invalidateLocalSessionInMemory(prevGen);
              await wipeUserSessionState(prevUid, {
                clearAll: false,
                expectedGeneration: prevGen,
                reactivate: Boolean(nextUid),
              });
            } else if (!prevUid && nextUid) {
              // Fresh session entry / initial auth load / same-account login:
              // idempotently joins an active fence (SG-07/SG-35) or rotates a terminated/missing fence (SG-01/SG-28)
              // WITHOUT blocking initial editor/page render if IndexedDB is slow or stalled.
              void activateOrReadLocalSessionFence().catch(() => undefined);
            }
            // Note: prevUid === nextUid (ordinary token refresh SG-25) leaves session_meta completely untouched.
            prevUidRef.current = nextUid;
            prevEmailVerifiedRef.current = nextUser ? Boolean(nextUser.emailVerified) : null;
            if (!mountedRef.current) return;

            setUser(nextUser);
            setAuthRevision((r) => r + 1);
            writeAuthHint(Boolean(nextUser));
            setResolvedOnce(true);
            setLoading(false);
          })();
        });
      })
      .catch(() => {
        subscribingRef.current = false;
        if (mountedRef.current) {
          setResolvedOnce(true);
          setLoading(false);
        }
      });
  }, [isConfigured, wipeUserSessionState]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
      subscribingRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isConfigured) {
      return;
    }

    const shouldDefer = isPublicDeferredAuthPath(pathname) && !readAuthHint();
    if (!shouldDefer) {
      ensureFirebaseSubscribed();
      return;
    }

    // Public route with no prior session hint: avoid pulling the Firebase Auth SDK
    // until the browser is idle so initial paint/load stay completely unblocked.
    let timerId: number | undefined;
    let idleId: number | undefined;

    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(() => ensureFirebaseSubscribed(), { timeout: 2500 });
    } else if (typeof window !== "undefined") {
      timerId = window.setTimeout(() => ensureFirebaseSubscribed(), 2000);
    }

    return () => {
      if (typeof window !== "undefined" && idleId !== undefined && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (typeof window !== "undefined" && timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, [ensureFirebaseSubscribed, isConfigured, pathname, resolvedOnce]);

  const signInGoogle = useCallback(async () => {
    cancelGoogleOneTapPrompt();
    clearOneTapCooldown();
    const fb = await loadFirebaseClient();
    ensureFirebaseSubscribed();
    await fb.signInWithGoogle();
  }, [ensureFirebaseSubscribed]);

  const signInGoogleCredential = useCallback(
    async (idToken: string, rawNonce?: string) => {
      clearOneTapCooldown();
      const fb = await loadFirebaseClient();
      ensureFirebaseSubscribed();
      await fb.signInWithGoogleCredential(idToken, rawNonce);
    },
    [ensureFirebaseSubscribed]
  );

  const signInEmail = useCallback(async (email: string, password: string) => {
    cancelGoogleOneTapPrompt();
    const fb = await loadFirebaseClient();
    ensureFirebaseSubscribed();
    await fb.signInWithEmail(email, password);
  }, [ensureFirebaseSubscribed]);

  const signUpEmail = useCallback(async (email: string, password: string) => {
    cancelGoogleOneTapPrompt();
    const fb = await loadFirebaseClient();
    ensureFirebaseSubscribed();
    await fb.signUpWithEmail(email, password);
  }, [ensureFirebaseSubscribed]);

  const resetPassword = useCallback(async (email: string) => {
    const fb = await loadFirebaseClient();
    await fb.sendPasswordReset(email);
  }, []);

  const sendVerificationEmail = useCallback(async () => {
    const expectedUid = prevUidRef.current;
    const expectedEpoch = authSessionEpochRef.current;
    if (!expectedUid) {
      return { alreadyVerified: false, stale: true };
    }
    const isCurrent = () =>
      mountedRef.current &&
      authSessionEpochRef.current === expectedEpoch &&
      prevUidRef.current === expectedUid;

    const fb = await loadFirebaseClient();
    if (!isCurrent()) {
      return { alreadyVerified: false, stale: true };
    }
    const result = await fb.sendCurrentUserEmailVerification({
      expectedUid,
      isCurrent,
    });
    if (result.stale || !isCurrent()) {
      return { alreadyVerified: false, stale: true };
    }
    if (result.alreadyVerified) {
      const refreshed = await fb.refreshEmailVerificationStatus({
        expectedUid,
        isCurrent,
      });
      if (refreshed && isCurrent()) {
        const nextVerified = Boolean(refreshed.emailVerified);
        if (prevEmailVerifiedRef.current !== nextVerified) {
          prevEmailVerifiedRef.current = nextVerified;
          setUser(refreshed);
          setAuthRevision((r) => r + 1);
        }
      }
    }
    return result;
  }, []);

  const refreshEmailVerification = useCallback(async (): Promise<boolean | null> => {
    const expectedUid = prevUidRef.current;
    const expectedEpoch = authSessionEpochRef.current;
    if (!expectedUid) return null;
    const isCurrent = () =>
      mountedRef.current &&
      authSessionEpochRef.current === expectedEpoch &&
      prevUidRef.current === expectedUid;

    const fb = await loadFirebaseClient();
    if (!isCurrent()) return null;
    const refreshed = await fb.refreshEmailVerificationStatus({
      expectedUid,
      isCurrent,
    });
    if (!refreshed || !isCurrent()) return null;

    const nextVerified = Boolean(refreshed.emailVerified);
    if (prevEmailVerifiedRef.current !== nextVerified) {
      prevEmailVerifiedRef.current = nextVerified;
      setUser(refreshed);
      setAuthRevision((r) => r + 1);
    }
    return nextVerified;
  }, []);

  const refreshUser = useCallback(async () => {
    const fb = await loadFirebaseClient();
    const refreshed = await fb.reloadCurrentUser();
    setUser(refreshed);
    setAuthRevision((r) => r + 1);
  }, []);

  const linkPassword = useCallback(async (newPassword: string) => {
    const fb = await loadFirebaseClient();
    const updated = await fb.linkPasswordToCurrentUser(newPassword);
    setUser(updated);
    setAuthRevision((r) => r + 1);
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const fb = await loadFirebaseClient();
      const updated = await fb.updateCurrentUserPassword(
        currentPassword,
        newPassword
      );
      setUser(updated);
      setAuthRevision((r) => r + 1);
    },
    []
  );

  const logout = useCallback(async () => {
    if (logoutInFlightRef.current) {
      return logoutInFlightRef.current;
    }
    const run = (async () => {
      const activeUid = prevUidRef.current ?? user?.uid ?? null;
      const expectedGeneration = getActiveLocalSessionFence()?.generation;
      prevUidRef.current = null;
      prevEmailVerifiedRef.current = null;
      authSessionEpochRef.current += 1;
      invalidateLocalSessionInMemory(expectedGeneration);
      if (expectedGeneration !== undefined) {
        broadcastLocalSessionEvent({ type: "terminated", generation: expectedGeneration });
      }
      if (activeUid) {
        clearVerificationEmailCooldown(activeUid);
        clearVerificationNoticeDismissal(activeUid);
      }
      disableGoogleOneTapAutoSelect();
      setOneTapCooldown(ONE_TAP_SIGNOUT_COOLDOWN_MS);
      writeAuthHint(false);
      await wipeUserSessionState(activeUid, {
        clearAll: true,
        expectedGeneration,
      });
      const fb = await loadFirebaseClient();
      await fb.signOutFirebase();
      setUser(null);
      setAuthRevision((r) => r + 1);
    })().finally(() => {
      logoutInFlightRef.current = null;
    });
    logoutInFlightRef.current = run;
    return run;
  }, [user?.uid, wipeUserSessionState]);

  const getToken = useCallback(async (forceRefresh = false) => {
    if (!isConfigured) return null;
    const fb = await loadFirebaseClient();
    return fb.getFirebaseIdToken(forceRefresh);
  }, [isConfigured]);

  const effectiveLoading =
    isConfigured &&
    (loading || (!resolvedOnce && !isPublicDeferredAuthPath(pathname)));

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authRevision,
      loading: effectiveLoading,
      isConfigured,
      signInGoogle,
      signInGoogleCredential,
      signInEmail,
      signUpEmail,
      resetPassword,
      sendVerificationEmail,
      refreshEmailVerification,
      linkPassword,
      changePassword,
      refreshUser,
      logout,
      getToken,
    }),
    [
      user,
      authRevision,
      effectiveLoading,
      isConfigured,
      signInGoogle,
      signInGoogleCredential,
      signInEmail,
      signUpEmail,
      resetPassword,
      sendVerificationEmail,
      refreshEmailVerification,
      linkPassword,
      changePassword,
      refreshUser,
      logout,
      getToken,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}

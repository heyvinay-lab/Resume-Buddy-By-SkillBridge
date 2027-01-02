import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createUserWithEmailAndPasswordMock = vi.hoisted(() => vi.fn());
const sendEmailVerificationMock = vi.hoisted(() => vi.fn());
const sendPasswordResetEmailMock = vi.hoisted(() => vi.fn());
const reloadMock = vi.hoisted(() => vi.fn());
const mockCurrentUser = vi.hoisted(() => ({
  current: null as Record<string, unknown> | null,
}));
const usePathnameMock = vi.hoisted(() => vi.fn(() => "/dashboard"));

vi.mock("next/navigation", () => ({
  usePathname: () => usePathnameMock(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("firebase/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("firebase/auth")>();
  return {
    ...actual,
    getAuth: () => ({
      get currentUser() {
        return mockCurrentUser.current;
      },
    }),
    initializeAuth: () => ({
      get currentUser() {
        return mockCurrentUser.current;
      },
    }),
    createUserWithEmailAndPassword: createUserWithEmailAndPasswordMock,
    sendEmailVerification: sendEmailVerificationMock,
    sendPasswordResetEmail: sendPasswordResetEmailMock,
    reload: reloadMock,
  };
});

import { AccountIdentityCard } from "@/components/settings/AccountIdentityCard";
import { EmailVerificationControl } from "@/components/settings/EmailVerificationControl";
import {
  clearVerificationEmailCooldown,
  EMAIL_VERIFICATION_COOLDOWN_SECONDS,
  EMAIL_VERIFICATION_STORAGE_PREFIX,
  getRemainingVerificationCooldown,
  maskEmailAddress,
  needsEmailVerification,
  recordVerificationEmailSent,
} from "@/lib/auth/email-verification";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

function stubWindowStorage() {
  const local = new Map<string, string>();
  const session = new Map<string, string>();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k: string) => local.get(k) ?? null,
      setItem: (k: string, v: string) => local.set(k, v),
      removeItem: (k: string) => local.delete(k),
    },
    sessionStorage: {
      getItem: (k: string) => session.get(k) ?? null,
      setItem: (k: string, v: string) => session.set(k, v),
      removeItem: (k: string) => session.delete(k),
    },
  });
  return { local, session };
}

describe("Email Verification — Helpers, Firebase Client, UI States & Password Reset Regression", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "synthetic-test-key");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", "demo-resume-buddy.firebaseapp.com");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "demo-resume-buddy");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_APP_ID", "1:000:web:synthetic");
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    createUserWithEmailAndPasswordMock.mockReset();
    sendEmailVerificationMock.mockReset();
    sendPasswordResetEmailMock.mockReset();
    reloadMock.mockReset();
    mockCurrentUser.current = null;
  });

  it("enforces 60-second cooldown boundaries and stores only numeric timestamps (zero PII)", () => {
    expect(EMAIL_VERIFICATION_COOLDOWN_SECONDS).toBe(60);
    const { local } = stubWindowStorage();

    expect(getRemainingVerificationCooldown("uid-1", 1_000_000)).toBe(0);
    recordVerificationEmailSent("uid-1", 1_000_000);
    expect(local.get(`${EMAIL_VERIFICATION_STORAGE_PREFIX}uid-1`)).toBe("1000000");

    expect(getRemainingVerificationCooldown("uid-1", 1_000_000)).toBe(60);
    expect(getRemainingVerificationCooldown("uid-1", 1_000_000 + 30_000)).toBe(30);
    expect(getRemainingVerificationCooldown("uid-1", 1_000_000 + 59_100)).toBe(1);
    expect(getRemainingVerificationCooldown("uid-1", 1_000_000 + 60_000)).toBe(0);
    expect(getRemainingVerificationCooldown("uid-1", 999_000)).toBe(60);

    clearVerificationEmailCooldown("uid-1");
    expect(getRemainingVerificationCooldown("uid-1", 1_000_000)).toBe(0);
    expect(local.size).toBe(0);
  });

  it("computes needsEmailVerification safely across Google, verified, unverified, and anonymous users", () => {
    expect(
      needsEmailVerification({ email: "g@example.test", emailVerified: true, isAnonymous: false })
    ).toBe(false);
    expect(
      needsEmailVerification({ email: "u@example.test", emailVerified: false, isAnonymous: false })
    ).toBe(true);
    expect(
      needsEmailVerification({ email: "a@example.test", emailVerified: false, isAnonymous: true })
    ).toBe(false);
    expect(
      needsEmailVerification({ email: null, emailVerified: false, isAnonymous: false })
    ).toBe(false);
  });

  it("sends Firebase email verification automatically on email/password signup and records cooldown", async () => {
    const { local } = stubWindowStorage();
    const newUser = {
      uid: "signup-uid-1",
      email: "new.student@example.test",
      emailVerified: false,
      isAnonymous: false,
    };
    createUserWithEmailAndPasswordMock.mockImplementation(async () => {
      mockCurrentUser.current = newUser;
      return { user: newUser };
    });
    sendEmailVerificationMock.mockResolvedValue(undefined);

    const { signUpWithEmail } = await import("@/lib/firebase/client");
    const cred = await signUpWithEmail("new.student@example.test", "StrongPass!2027");

    expect(cred.user.uid).toBe("signup-uid-1");
    expect(sendEmailVerificationMock).toHaveBeenCalledTimes(1);
    expect(sendEmailVerificationMock).toHaveBeenCalledWith(newUser);
    expect(local.has(`${EMAIL_VERIFICATION_STORAGE_PREFIX}signup-uid-1`)).toBe(true);
  });

  it("treats initial verification email delivery failure as non-fatal during registration", async () => {
    stubWindowStorage();
    const newUser = {
      uid: "signup-uid-2",
      email: "retry.student@example.test",
      emailVerified: false,
      isAnonymous: false,
    };
    createUserWithEmailAndPasswordMock.mockResolvedValue({ user: newUser });
    sendEmailVerificationMock.mockRejectedValue({ code: "auth/too-many-requests" });

    const { signUpWithEmail } = await import("@/lib/firebase/client");
    const cred = await signUpWithEmail("retry.student@example.test", "StrongPass!2027");
    expect(cred.user.uid).toBe("signup-uid-2");
    expect(sendEmailVerificationMock).toHaveBeenCalledTimes(1);
    expect(getRemainingVerificationCooldown("signup-uid-2")).toBe(0);
  });

  it("skips resend for already-verified Google accounts and refreshes ID token when newly verified", async () => {
    stubWindowStorage();
    const googleUser = {
      uid: "google-verified-1",
      email: "google@example.test",
      emailVerified: true,
      isAnonymous: false,
      getIdToken: vi.fn().mockResolvedValue("fresh-jwt"),
    };
    mockCurrentUser.current = googleUser;
    recordVerificationEmailSent("google-verified-1");

    const { sendCurrentUserEmailVerification, refreshEmailVerificationStatus } =
      await import("@/lib/firebase/client");

    const skipResult = await sendCurrentUserEmailVerification();
    expect(skipResult).toEqual({ alreadyVerified: true, stale: false });
    expect(sendEmailVerificationMock).not.toHaveBeenCalled();
    expect(getRemainingVerificationCooldown("google-verified-1")).toBe(0);

    // Unverified -> verified transition via refresh reloads user and forces token refresh
    const transitioningUser = {
      uid: "email-uid-9",
      email: "verify.me@example.test",
      emailVerified: false,
      isAnonymous: false,
      getIdToken: vi.fn().mockResolvedValue("verified-jwt"),
    };
    mockCurrentUser.current = transitioningUser;
    reloadMock.mockImplementation(async (u: { emailVerified: boolean }) => {
      u.emailVerified = true;
    });

    const refreshed = await refreshEmailVerificationStatus();
    expect(reloadMock).toHaveBeenCalledTimes(1);
    expect(transitioningUser.getIdToken).toHaveBeenCalledWith(true);
    expect(refreshed?.emailVerified).toBe(true);
  });

  it("preserves password reset flow cleanly alongside email verification", async () => {
    sendPasswordResetEmailMock.mockResolvedValue(undefined);
    const { sendPasswordReset } = await import("@/lib/firebase/client");
    await sendPasswordReset("reset.user@example.test");
    expect(sendPasswordResetEmailMock).toHaveBeenCalledTimes(1);
    expect(sendPasswordResetEmailMock.mock.calls[0]?.[1]).toBe("reset.user@example.test");
  });

  it("renders Verified for Google/verified users and Not verified + controls for unverified email users", () => {
    const Wrap = ThemeProvider as ComponentType<{ children?: ReactNode }>;
    const verifiedHtml = renderToStaticMarkup(
      createElement(
        Wrap,
        null,
        createElement(AccountIdentityCard, {
          uid: "g-1",
          displayName: "Google Member",
          email: "google@example.test",
          photoURL: null,
          emailVerified: true,
          isAnonymous: false,
          hasGoogle: true,
          hasPassword: false,
          signingOut: false,
          onSignOut: () => {},
          onSendVerification: async () => ({ alreadyVerified: true }),
          onRefreshVerification: async () => true,
        })
      )
    );
    expect(verifiedHtml).toContain("Verified");
    expect(verifiedHtml).not.toContain("Not verified");
    expect(verifiedHtml).not.toContain("Resend verification email");

    const unverifiedHtml = renderToStaticMarkup(
      createElement(
        Wrap,
        null,
        createElement(AccountIdentityCard, {
          uid: "e-1",
          displayName: "New Student",
          email: "student@example.test",
          photoURL: null,
          emailVerified: false,
          isAnonymous: false,
          hasGoogle: false,
          hasPassword: true,
          signingOut: false,
          onSignOut: () => {},
          onSendVerification: async () => ({ alreadyVerified: false }),
          onRefreshVerification: async () => false,
        })
      )
    );
    expect(unverifiedHtml).toContain("Not verified");
    expect(unverifiedHtml).toContain("Resend verification email");
    expect(unverifiedHtml).toContain("Refresh status");

    stubWindowStorage();
    recordVerificationEmailSent("e-cool");
    const cooldownHtml = renderToStaticMarkup(
      createElement(EmailVerificationControl, {
        uid: "e-cool",
        email: "student@example.test",
        onSendVerification: async () => ({ alreadyVerified: false }),
        onRefreshVerification: async () => false,
      })
    );
    expect(cooldownHtml).toMatch(/Resend in (5\d|60)s/);
  });

  it("masks email addresses for ambient reminder display without altering underlying email", () => {
    expect(maskEmailAddress("vinay@example.com")).toBe("v***y@example.com");
    expect(maskEmailAddress("ab@example.com")).toBe("a***@example.com");
    expect(maskEmailAddress("x@example.com")).toBe("*@example.com");
    expect(maskEmailAddress("not-an-email")).toBe("your email");
    expect(maskEmailAddress(null)).toBe("your email");

    const maskedHtml = renderToStaticMarkup(
      createElement(EmailVerificationControl, {
        uid: "mask-1",
        email: "vinay@example.com",
        displayEmail: maskEmailAddress("vinay@example.com"),
        compact: true,
        onSendVerification: async () => ({ alreadyVerified: false }),
        onRefreshVerification: async () => false,
      })
    );
    expect(maskedHtml).toContain("v***y@example.com");
    expect(maskedHtml).not.toContain("vinay@example.com");
  });

  it("ignores obsolete refreshEmailVerificationStatus resolving after logout", async () => {
    const { local } = stubWindowStorage();
    const alice = {
      uid: "alice-logout-1",
      email: "alice@example.test",
      emailVerified: false,
      isAnonymous: false,
      getIdToken: vi.fn().mockResolvedValue("stale-jwt"),
    };
    mockCurrentUser.current = alice;
    recordVerificationEmailSent("alice-logout-1", 1_000_000);

    let resolveReload!: () => void;
    reloadMock.mockImplementation(
      () =>
        new Promise<void>((res) => {
          resolveReload = res;
        })
    );

    const { refreshEmailVerificationStatus, bumpAuthLifecycleEpoch } = await import(
      "@/lib/firebase/client"
    );
    const pending = refreshEmailVerificationStatus({ expectedUid: "alice-logout-1" });

    // Simulate logout before reload finishes
    mockCurrentUser.current = null;
    bumpAuthLifecycleEpoch();
    alice.emailVerified = true;
    resolveReload();

    const result = await pending;
    expect(result).toBeNull();
    expect(alice.getIdToken).not.toHaveBeenCalled();
    expect(local.get(`${EMAIL_VERIFICATION_STORAGE_PREFIX}alice-logout-1`)).toBe("1000000");
  });

  it("ignores obsolete refreshEmailVerificationStatus resolving after account switch (A -> B)", async () => {
    const { local } = stubWindowStorage();
    const userA = {
      uid: "alice-switch",
      email: "alice@example.test",
      emailVerified: false,
      isAnonymous: false,
      getIdToken: vi.fn().mockResolvedValue("alice-jwt"),
    };
    const userB = {
      uid: "bob-switch",
      email: "bob@example.test",
      emailVerified: false,
      isAnonymous: false,
      getIdToken: vi.fn().mockResolvedValue("bob-jwt"),
    };
    mockCurrentUser.current = userA;
    recordVerificationEmailSent("alice-switch", 1_000_000);
    recordVerificationEmailSent("bob-switch", 2_000_000);

    let resolveReload!: () => void;
    reloadMock.mockImplementation(
      () =>
        new Promise<void>((res) => {
          resolveReload = res;
        })
    );

    const { refreshEmailVerificationStatus, bumpAuthLifecycleEpoch } = await import(
      "@/lib/firebase/client"
    );
    const pending = refreshEmailVerificationStatus({ expectedUid: "alice-switch" });

    // Switch active account to User B while User A's reload is still in flight
    mockCurrentUser.current = userB;
    bumpAuthLifecycleEpoch();
    userA.emailVerified = true;
    resolveReload();

    const result = await pending;
    expect(result).toBeNull();
    expect(userA.getIdToken).not.toHaveBeenCalled();
    expect(userB.getIdToken).not.toHaveBeenCalled();
    expect(local.get(`${EMAIL_VERIFICATION_STORAGE_PREFIX}alice-switch`)).toBe("1000000");
    expect(local.get(`${EMAIL_VERIFICATION_STORAGE_PREFIX}bob-switch`)).toBe("2000000");
  });

  it("ignores obsolete refreshEmailVerificationStatus and resend after same-account logout and re-login", async () => {
    const { local } = stubWindowStorage();
    const aliceSession1 = {
      uid: "alice-same-uid",
      email: "alice@example.test",
      emailVerified: false,
      isAnonymous: false,
      getIdToken: vi.fn().mockResolvedValue("s1-jwt"),
    };
    const aliceSession2 = {
      uid: "alice-same-uid",
      email: "alice@example.test",
      emailVerified: false,
      isAnonymous: false,
      getIdToken: vi.fn().mockResolvedValue("s2-jwt"),
    };
    mockCurrentUser.current = aliceSession1;
    recordVerificationEmailSent("alice-same-uid", 1_000_000);

    let resolveReload!: () => void;
    reloadMock.mockImplementation(
      () =>
        new Promise<void>((res) => {
          resolveReload = res;
        })
    );
    let resolveSend!: () => void;
    sendEmailVerificationMock.mockImplementation(
      () =>
        new Promise<void>((res) => {
          resolveSend = res;
        })
    );

    const {
      refreshEmailVerificationStatus,
      sendCurrentUserEmailVerification,
      bumpAuthLifecycleEpoch,
    } = await import("@/lib/firebase/client");

    const pendingRefresh = refreshEmailVerificationStatus({ expectedUid: "alice-same-uid" });
    const pendingResend = sendCurrentUserEmailVerification({ expectedUid: "alice-same-uid" });

    // Logout, then re-login as the SAME UID with a new User instance
    mockCurrentUser.current = null;
    bumpAuthLifecycleEpoch();
    mockCurrentUser.current = aliceSession2;
    bumpAuthLifecycleEpoch();

    aliceSession1.emailVerified = true;
    resolveReload();
    resolveSend();

    const [refreshRes, resendRes] = await Promise.all([pendingRefresh, pendingResend]);
    expect(refreshRes).toBeNull();
    expect(resendRes).toEqual({ alreadyVerified: false, stale: true });
    expect(aliceSession1.getIdToken).not.toHaveBeenCalled();
    expect(aliceSession2.getIdToken).not.toHaveBeenCalled();
    // Obsolete resend must NOT overwrite cooldown timestamp
    expect(local.get(`${EMAIL_VERIFICATION_STORAGE_PREFIX}alice-same-uid`)).toBe("1000000");
  });
});

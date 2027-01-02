import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const usePathnameMock = vi.hoisted(() => vi.fn(() => "/dashboard"));
const verifyFirebaseIdTokenMock = vi.hoisted(() => vi.fn());
const getFirebaseAdminAuthMock = vi.hoisted(() => vi.fn());
const getSupabaseServerClientMock = vi.hoisted(() => vi.fn());
const reauthenticateWithPopupMock = vi.hoisted(() => vi.fn());
const linkWithCredentialMock = vi.hoisted(() => vi.fn());
const reloadMock = vi.hoisted(() => vi.fn());
const mockCurrentUser = vi.hoisted(() => ({ current: null as Record<string, unknown> | null }));

vi.mock("next/navigation", () => ({
  usePathname: () => usePathnameMock(),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
}));

vi.mock("@/lib/firebase/admin", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/firebase/admin")>();
  return {
    ...actual,
    verifyFirebaseIdToken: verifyFirebaseIdTokenMock,
    getFirebaseAdminAuth: getFirebaseAdminAuthMock,
  };
});

vi.mock("@/lib/supabase/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase/server")>();
  return {
    ...actual,
    getSupabaseServerClient: getSupabaseServerClientMock,
  };
});

vi.mock("firebase/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("firebase/auth")>();
  return {
    ...actual,
    getAuth: () => ({
      currentUser: mockCurrentUser.current,
    }),
    reauthenticateWithPopup: reauthenticateWithPopupMock,
    linkWithCredential: linkWithCredentialMock,
    reload: reloadMock,
  };
});

import { GET as getAccountOverview } from "@/app/api/account/route";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { HomeThemeSwitcher } from "@/components/home/HomeThemeSwitcher";
import { AccountIdentityCard } from "@/components/settings/AccountIdentityCard";
import { AppearanceSettings } from "@/components/settings/AppearanceSettings";
import { DeleteAccountSection } from "@/components/settings/DeleteAccountSection";
import { getPasswordValidation } from "@/components/settings/PasswordRequirements";
import { PublishedLinksSettings } from "@/components/settings/PublishedLinksSettings";
import { SecuritySettings } from "@/components/settings/SecuritySettings";
import { SettingsHeader } from "@/components/settings/SettingsHeader";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { resolveSettingsBackHref } from "@/lib/auth/return-path";
import { authMessage } from "@/lib/firebase/client";

function WithProviders({ children }: { children: ReactNode }) {
  return createElement(
    ThemeProvider,
    null,
    createElement(
      ToastProvider,
      null,
      createElement(AuthProvider, null, children)
    )
  );
}

describe("Account Settings Redesign & Security Architecture", () => {
  beforeEach(() => {
    usePathnameMock.mockReturnValue("/settings");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    verifyFirebaseIdTokenMock.mockReset();
    getFirebaseAdminAuthMock.mockReset();
    getSupabaseServerClientMock.mockReset();
    reauthenticateWithPopupMock.mockReset();
    linkWithCredentialMock.mockReset();
    reloadMock.mockReset();
    mockCurrentUser.current = null;
  });

  it("validates safe internal back destinations and blocks external or loop routes", () => {
    expect(resolveSettingsBackHref("/dashboard?filter=published")).toBe(
      "/dashboard?filter=published"
    );
    expect(resolveSettingsBackHref("/profile?section=education")).toBe(
      "/profile?section=education"
    );
    expect(
      resolveSettingsBackHref("/resumes/123e4567-e89b-42d3-a456-426614174000")
    ).toBe("/resumes/123e4567-e89b-42d3-a456-426614174000");
    expect(resolveSettingsBackHref("/preview")).toBe("/preview");
    expect(resolveSettingsBackHref("/help")).toBe("/help");
    expect(
      resolveSettingsBackHref(
        "https://app.resumebuddy.test/profile",
        "https://app.resumebuddy.test"
      )
    ).toBe("/profile");

    // Loop & open-redirect rejections
    expect(resolveSettingsBackHref("/settings")).toBe("/dashboard");
    expect(resolveSettingsBackHref("/sign-in")).toBe("/dashboard");
    expect(resolveSettingsBackHref("/onboarding")).toBe("/dashboard");
    expect(
      resolveSettingsBackHref(
        "https://evil.example/steal",
        "https://app.resumebuddy.test"
      )
    ).toBe("/dashboard");
    expect(resolveSettingsBackHref("//evil.example")).toBe("/dashboard");
    expect(resolveSettingsBackHref("/\\evil.example")).toBe("/dashboard");
  });

  it("hides HomeThemeSwitcher on /settings while keeping it rendered on other routes", () => {
    usePathnameMock.mockReturnValue("/settings");
    const onSettingsHtml = renderToStaticMarkup(
      createElement(ThemeProvider, null, createElement(HomeThemeSwitcher))
    );
    expect(onSettingsHtml).toBe("");

    usePathnameMock.mockReturnValue("/dashboard");
    const onDashboardHtml = renderToStaticMarkup(
      createElement(ThemeProvider, null, createElement(HomeThemeSwitcher))
    );
    expect(onDashboardHtml).toContain("Light");
    expect(onDashboardHtml).toContain("Dark");
  });

  it("renders centered Account Settings navigation bar without middle tabs or duplicated H1", () => {
    const html = renderToStaticMarkup(
      createElement(WithProviders, null, createElement(SettingsHeader))
    );
    expect(html).toContain("grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]");
    expect(html).toContain("<h1");
    expect(html).toContain("Account Settings");
    expect(html).toContain('aria-label="Back"');
    expect(html).toContain('href="/create"');
    expect(html).toContain("New Resume");
    expect(html).not.toContain("My Resumes");
    expect(html).not.toContain("Career Profile");
  });

  it("renders real connected providers and appropriate Security CTA per auth provider type", () => {
    const googleOnlyIdentity = renderToStaticMarkup(
      createElement(AccountIdentityCard, {
        displayName: "Vinay Kumar",
        email: "vinay@example.test",
        photoURL: null,
        emailVerified: true,
        isAnonymous: false,
        hasGoogle: true,
        hasPassword: false,
        signingOut: false,
        onSignOut: () => {},
      })
    );
    expect(googleOnlyIdentity).toContain("Vinay Kumar");
    expect(googleOnlyIdentity).toContain("vinay@example.test");
    expect(googleOnlyIdentity).toContain("Verified");
    expect(googleOnlyIdentity).toContain("Google");
    expect(googleOnlyIdentity).not.toContain("Email and password");

    const googleOnlySecurity = renderToStaticMarkup(
      createElement(SecuritySettings, {
        email: "vinay@example.test",
        hasGoogle: true,
        hasPassword: false,
        isAnonymous: false,
        busy: false,
        onOpenSetPassword: () => {},
        onOpenChangePassword: () => {},
      })
    );
    expect(googleOnlySecurity).toContain("Set password");
    expect(googleOnlySecurity).not.toContain("Change password");

    const linkedIdentity = renderToStaticMarkup(
      createElement(AccountIdentityCard, {
        displayName: "Vinay Kumar",
        email: "vinay@example.test",
        photoURL: null,
        emailVerified: true,
        isAnonymous: false,
        hasGoogle: true,
        hasPassword: true,
        signingOut: false,
        onSignOut: () => {},
      })
    );
    expect(linkedIdentity).toContain("Google");
    expect(linkedIdentity).toContain("Email and password");

    const passwordSecurity = renderToStaticMarkup(
      createElement(SecuritySettings, {
        email: "vinay@example.test",
        hasGoogle: true,
        hasPassword: true,
        isAnonymous: false,
        busy: false,
        onOpenSetPassword: () => {},
        onOpenChangePassword: () => {},
      })
    );
    expect(passwordSecurity).toContain("Change password");
    expect(passwordSecurity).not.toContain("Set password");

    const anonSecurity = renderToStaticMarkup(
      createElement(SecuritySettings, {
        email: null,
        hasGoogle: false,
        hasPassword: false,
        isAnonymous: true,
        busy: false,
        onOpenSetPassword: () => {},
        onOpenChangePassword: () => {},
        onUpgradeGoogle: async () => {},
        onUpgradeEmail: async () => {},
      })
    );
    expect(anonSecurity).toContain("Secure your account");
    expect(anonSecurity).toContain("Link Google account");
  });

  it("renders Appearance radio group, Published links CTA, and Delete account section", () => {
    const appearanceHtml = renderToStaticMarkup(
      createElement(ThemeProvider, null, createElement(AppearanceSettings))
    );
    expect(appearanceHtml).toContain('role="radiogroup"');
    expect(appearanceHtml).toContain('role="radio"');
    expect(appearanceHtml).toContain("Light");
    expect(appearanceHtml).toContain("Dark");
    expect(appearanceHtml).toContain("System");

    const linksHtml = renderToStaticMarkup(
      createElement(PublishedLinksSettings, {
        publishedLinksCount: 3,
        loading: false,
      })
    );
    expect(linksHtml).toContain("3 active published resume links.");
    expect(linksHtml).toContain('href="/dashboard?filter=published"');
    expect(linksHtml).toContain("Manage links");

    const dangerHtml = renderToStaticMarkup(
      createElement(DeleteAccountSection, {
        onOpenDelete: () => {},
      })
    );
    expect(dangerHtml).toContain("Delete workspace and account");
    expect(dangerHtml).toContain("Delete account");
  });

  it("enforces password validation rules without silently truncating long passphrases", () => {
    expect(getPasswordValidation("short", "short").isValid).toBe(false);
    expect(getPasswordValidation("12345678", "12345678").meetsMinimum).toBe(true);
    expect(getPasswordValidation("12345678", "12345678").meetsRecommended).toBe(false);
    expect(getPasswordValidation("correct horse battery staple", "correct horse battery staple")).toMatchObject({
      meetsMinimum: true,
      meetsRecommended: true,
      matchesConfirmation: true,
      isValid: true,
    });
    const longPassphrase = "p".repeat(72);
    expect(
      getPasswordValidation(longPassphrase, longPassphrase, "old-password").isValid
    ).toBe(true);
    expect(
      getPasswordValidation("same-pass-1234", "same-pass-1234", "same-pass-1234")
        .differsFromCurrent
    ).toBe(false);
  });

  it("maps Firebase errors cleanly without exposing raw internal error codes", () => {
    const safe = authMessage({
      code: "auth/requires-recent-login",
      message: "Firebase: Error (auth/requires-recent-login).",
    });
    expect(safe).toBe("For security, confirm your sign-in again before continuing.");
    expect(safe).not.toContain("auth/requires-recent-login");

    const unknown = authMessage({
      code: "auth/internal-unexpected-trace",
      message: "SECRET_INTERNAL_STACK",
    });
    expect(unknown).not.toContain("SECRET_INTERNAL_STACK");
    expect(unknown).not.toContain("auth/internal-unexpected-trace");
  });

  it("links email/password credential onto existing Google user UID after Google reauth", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "test-api-key");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", "demo.firebaseapp.com");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "demo-resume-buddy");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_APP_ID", "1:123:web:abc");

    vi.resetModules();
    const { linkPasswordToCurrentUser: freshLinkPassword } = await import(
      "@/lib/firebase/client"
    );

    const fakeUser = {
      uid: "google-uid-42",
      email: "vinay@example.test",
      isAnonymous: false,
      providerData: [{ providerId: "google.com" }],
      getIdToken: vi.fn().mockResolvedValue("refreshed-token"),
    };
    mockCurrentUser.current = fakeUser;

    reauthenticateWithPopupMock.mockResolvedValue({ user: fakeUser });
    linkWithCredentialMock.mockImplementation(async (userObj) => {
      userObj.providerData = [
        { providerId: "google.com" },
        { providerId: "password" },
      ];
      return { user: userObj };
    });
    reloadMock.mockResolvedValue(undefined);

    const linkedUser = await freshLinkPassword("correct horse battery staple");
    expect(reauthenticateWithPopupMock).toHaveBeenCalledTimes(1);
    expect(linkWithCredentialMock).toHaveBeenCalledTimes(1);
    expect(linkedUser.uid).toBe("google-uid-42");
    expect(linkedUser.providerData.some((p) => p.providerId === "password")).toBe(
      true
    );
  });

  it("serves real provider metadata and published link counts from GET /api/account with private no-store", async () => {
    vi.stubEnv("RATE_LIMIT_SECRET", "test-rate-limit-secret");

    const unauth = await getAccountOverview(
      new Request("http://localhost/api/account")
    );
    expect(unauth.status).toBe(401);

    verifyFirebaseIdTokenMock.mockResolvedValue({
      uid: "user-google-1",
      firebase: { sign_in_provider: "google.com" },
    });
    getFirebaseAdminAuthMock.mockResolvedValue({
      getUser: vi.fn().mockResolvedValue({
        uid: "user-google-1",
        emailVerified: true,
        providerData: [{ providerId: "google.com" }],
        passwordHash: undefined,
      }),
    });

    const eqUserMock = vi.fn().mockResolvedValue({ count: 2, error: null });
    const eqPublishedMock = vi.fn(() => ({ eq: eqUserMock }));
    const selectMock = vi.fn(() => ({ eq: eqPublishedMock }));
    getSupabaseServerClientMock.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: 0, error: null }),
      from: vi.fn(() => ({ select: selectMock })),
    });

    const googleRes = await getAccountOverview(
      new Request("http://localhost/api/account", {
        headers: { Authorization: "Bearer valid-token" },
      })
    );
    expect(googleRes.status).toBe(200);
    expect(googleRes.headers.get("cache-control")).toBe("private, no-store");
    expect(await googleRes.json()).toEqual({
      status: "ok",
      isAnonymous: false,
      emailVerified: true,
      providers: ["google.com"],
      hasPassword: false,
      publishedLinksCount: 2,
    });
  });
});

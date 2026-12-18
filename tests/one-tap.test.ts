import { afterEach, describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import {
  getGoogleOneTapClientId,
  shouldInitializeGoogleOneTap,
} from "@/lib/auth/one-tap";

describe("Google One Tap eligibility & security headers", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  });

  it("validates Google OAuth Web Client IDs and rejects placeholders or invalid formats", () => {
    expect(getGoogleOneTapClientId(undefined)).toBeNull();
    expect(getGoogleOneTapClientId("")).toBeNull();
    expect(getGoogleOneTapClientId("   ")).toBeNull();
    expect(getGoogleOneTapClientId("your-client-id.apps.googleusercontent.com")).toBeNull();
    expect(getGoogleOneTapClientId("placeholder.apps.googleusercontent.com")).toBeNull();
    expect(getGoogleOneTapClientId("not-a-google-client-id")).toBeNull();
    expect(getGoogleOneTapClientId("12345 apps.googleusercontent.com")).toBeNull();

    expect(
      getGoogleOneTapClientId("  1234567890-abcdef123456.apps.googleusercontent.com  ")
    ).toBe("1234567890-abcdef123456.apps.googleusercontent.com");
  });

  it("enforces all readiness, emulator, user-session, and cooldown guards", () => {
    const validClientId = "1234567890-abcdef123456.apps.googleusercontent.com";
    const base = {
      clientId: validClientId,
      isConfigured: true,
      loading: false,
      hasUser: false,
      isEmulator: false,
      disabled: false,
      cooldownUntil: 0,
      now: 10_000,
    };

    expect(shouldInitializeGoogleOneTap(base)).toBe(true);
    expect(shouldInitializeGoogleOneTap({ ...base, clientId: null })).toBe(false);
    expect(shouldInitializeGoogleOneTap({ ...base, isConfigured: false })).toBe(false);
    expect(shouldInitializeGoogleOneTap({ ...base, loading: true })).toBe(false);
    expect(shouldInitializeGoogleOneTap({ ...base, hasUser: true })).toBe(false);
    expect(shouldInitializeGoogleOneTap({ ...base, isEmulator: true })).toBe(false);
    expect(shouldInitializeGoogleOneTap({ ...base, disabled: true })).toBe(false);
    expect(shouldInitializeGoogleOneTap({ ...base, cooldownUntil: 15_000, now: 10_000 })).toBe(
      false
    );
    expect(shouldInitializeGoogleOneTap({ ...base, cooldownUntil: 10_000, now: 10_000 })).toBe(
      true
    );
  });

  it("sets Cross-Origin-Opener-Policy same-origin-allow-popups for GIS/Firebase OAuth", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const rootRule = rules.find((rule) => rule.source === "/:path*");
    expect(rootRule).toBeDefined();
    expect(rootRule?.headers).toContainEqual({
      key: "Cross-Origin-Opener-Policy",
      value: "same-origin-allow-popups",
    });
  });
});

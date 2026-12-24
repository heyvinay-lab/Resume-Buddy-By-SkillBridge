import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AuthHeader } from "@/components/navigation/AuthHeader";
import { MarketingHeader } from "@/components/navigation/MarketingHeader";
import { OnboardingHeader } from "@/components/onboarding/OnboardingHeader";
import { OnboardingStoryBeat } from "@/components/onboarding/OnboardingStoryBeat";
import { toTitleCaseFirstName } from "@/components/onboarding/onboarding-types";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { MotionRoot } from "@/components/ui/MotionPrimitives";
import {
  decidePostAuthRoute,
  readOnboardingDismissed,
  writeOnboardingDismissed,
} from "@/lib/auth/onboarding-status";
import { buildSignInHref, resolveSignInReturn } from "@/lib/auth/return-path";
import {
  GET as getOnboarding,
  PATCH as patchOnboarding,
  POST as postOnboarding,
} from "@/app/api/onboarding/route";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

describe("Auth-First Entry, Onboarding Routing & Zero Guest Mode", () => {
  it("validates relative ?next= destinations and blocks open redirects", () => {
    expect(resolveSignInReturn("/dashboard")).toBe("/dashboard");
    expect(resolveSignInReturn("/dashboard?filter=base")).toBe("/dashboard?filter=base");
    expect(resolveSignInReturn("/dashboard?filter=tailored")).toBe("/dashboard?filter=tailored");
    expect(resolveSignInReturn("/dashboard?filter=published")).toBe(
      "/dashboard?filter=published"
    );
    expect(resolveSignInReturn("/published")).toBe("/dashboard?filter=published");
    expect(resolveSignInReturn("/dashboard?filter=unknown")).toBe("/dashboard");
    expect(resolveSignInReturn("/tailor")).toBe("/tailor");
    expect(resolveSignInReturn("/tailor?template=technical")).toBe(
      "/tailor?template=technical"
    );
    expect(resolveSignInReturn("/onboarding?template=executive")).toBe(
      "/onboarding?template=executive"
    );
    expect(resolveSignInReturn("/create?mode=blank&template=technical")).toBe(
      "/create?mode=blank&template=technical"
    );
    expect(
      resolveSignInReturn("/resumes/12345678-1234-4234-9234-1234567890ab?view=preview")
    ).toBe("/resumes/12345678-1234-4234-9234-1234567890ab?view=preview");

    expect(resolveSignInReturn("//evil.com")).toBe("/dashboard");
    expect(resolveSignInReturn("/\\evil.com")).toBe("/dashboard");
    expect(resolveSignInReturn("https://evil.com/phish")).toBe("/dashboard");
    expect(resolveSignInReturn("/create?mode=unknown")).toBe("/dashboard");
    expect(resolveSignInReturn("/create?template=not-real")).toBe("/dashboard");
    expect(resolveSignInReturn("/dashboard#hash")).toBe("/dashboard");

    expect(buildSignInHref("/create?template=technical")).toBe(
      "/sign-in?next=%2Fcreate%3Ftemplate%3Dtechnical"
    );
  });

  it("routes new, returning, and dismissed users cleanly without loops", () => {
    // Brand-new user lands in /onboarding (and retains template choice)
    expect(
      decidePostAuthRoute({
        intendedPath: "/dashboard",
        needsOnboarding: true,
        dismissedLocally: false,
      })
    ).toBe("/onboarding");

    expect(
      decidePostAuthRoute({
        intendedPath: "/create?template=technical",
        needsOnboarding: true,
        dismissedLocally: false,
      })
    ).toBe("/onboarding?template=classic");

    // Explicit blank deep-link continues straight to /create?mode=blank
    expect(
      decidePostAuthRoute({
        intendedPath: "/create?mode=blank",
        needsOnboarding: true,
        dismissedLocally: false,
      })
    ).toBe("/create?mode=blank");

    // Returning user bypasses /onboarding and opens destination or /dashboard
    expect(
      decidePostAuthRoute({
        intendedPath: "/tailor",
        needsOnboarding: false,
        dismissedLocally: false,
      })
    ).toBe("/tailor");

    expect(
      decidePostAuthRoute({
        intendedPath: "/onboarding",
        needsOnboarding: false,
        dismissedLocally: false,
      })
    ).toBe("/dashboard");

    // Skipped / dismissed user never bounces back into /onboarding
    expect(
      decidePostAuthRoute({
        intendedPath: "/dashboard",
        needsOnboarding: true,
        dismissedLocally: true,
      })
    ).toBe("/dashboard");
  });

  it("persists local onboarding dismissal per UID cleanly", () => {
    const localMap = new Map<string, string>();
    const sessionMap = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => localMap.get(k) ?? null,
        setItem: (k: string, v: string) => localMap.set(k, v),
        removeItem: (k: string) => localMap.delete(k),
      },
      sessionStorage: {
        getItem: (k: string) => sessionMap.get(k) ?? null,
        setItem: (k: string, v: string) => sessionMap.set(k, v),
        removeItem: (k: string) => sessionMap.delete(k),
      },
    };

    try {
      expect(readOnboardingDismissed("user-new")).toBe(false);
      writeOnboardingDismissed("user-new", true);
      expect(readOnboardingDismissed("user-new")).toBe(true);
      expect(readOnboardingDismissed("other-user")).toBe(false);
      writeOnboardingDismissed("user-new", false);
      expect(readOnboardingDismissed("user-new")).toBe(false);
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });

  it("rejects unauthenticated GET, PATCH, and POST on /api/onboarding with 401", async () => {
    const [getRes, patchRes, postRes] = await Promise.all([
      getOnboarding(new Request("http://localhost/api/onboarding")),
      patchOnboarding(
        new Request("http://localhost/api/onboarding", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "dismiss" }),
        })
      ),
      postOnboarding(
        new Request("http://localhost/api/onboarding", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile: { full_name: "Test User" } }),
        })
      ),
    ]);

    expect(getRes.status).toBe(401);
    expect(patchRes.status).toBe(401);
    expect(postRes.status).toBe(401);
  });

  it("renders Onboarding Header & Story Beat without Guest UI and title-cases greetings", () => {
    expect(toTitleCaseFirstName("vinay")).toBe("Vinay");
    expect(toTitleCaseFirstName("  ALEXANDRA smith ")).toBe("Alexandra");
    expect(toTitleCaseFirstName("")).toBe("");

    const Wrap = ({ children }: { children?: ReactNode }) =>
      createElement(
        ThemeProvider,
        null,
        createElement(MotionRoot, null, children)
      );

    const headerHtml = renderToStaticMarkup(
      createElement(
        Wrap as ComponentType<{ children?: ReactNode }>,
        null,
        createElement(OnboardingHeader, {
          navMode: "stages",
          stage: "welcome",
          highestStageReached: "details",
          onSelectStage: () => {},
          onSkip: () => {},
        })
      )
    );
    expect(headerHtml).toContain("Resume Buddy");
    expect(headerHtml).toContain("Skip for now");
    expect(headerHtml).toContain("Welcome");
    expect(headerHtml).toContain("Your Details");
    expect(headerHtml).toContain("Review");
    expect(headerHtml).not.toMatch(/guest/i);

    const storyHtml = renderToStaticMarkup(
      createElement(
        Wrap as ComponentType<{ children?: ReactNode }>,
        null,
        createElement(OnboardingStoryBeat, {
          firstName: "Vinay",
          onContinue: () => {},
        })
      )
    );
    expect(storyHtml).toContain("Welcome, Vinay");
    expect(storyHtml).toContain("Your career, one profile.");
    expect(storyHtml).toContain("Every resume, tailored.");
    expect(storyHtml).toContain("Get Started");
    expect(storyHtml).not.toMatch(/30 sec|72%|92%|guest/i);

    const marketingHtml = renderToStaticMarkup(
      createElement(
        Wrap as ComponentType<{ children?: ReactNode }>,
        null,
        createElement(MarketingHeader)
      )
    );
    expect(marketingHtml).toContain("/sign-in?next=%2Fcreate");
    expect(marketingHtml).not.toMatch(/guest/i);

    const authHeaderHtml = renderToStaticMarkup(
      createElement(
        Wrap as ComponentType<{ children?: ReactNode }>,
        null,
        createElement(AuthHeader)
      )
    );
    expect(authHeaderHtml).not.toMatch(/guest/i);
  });
});

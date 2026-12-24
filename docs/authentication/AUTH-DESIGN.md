# Authentication UI & Visual Design Specification

## Visual Architecture
The authentication view (`/sign-in` and gated route overlays via `AuthGateView`) uses a dedicated, single-task studio layout rather than marketing chrome:
- **Dedicated Navbar (`AuthHeader.tsx`):**
  - Left: Circular/pill Back link (`ArrowLeft`) resolving via `resolveAuthBackHref`.
  - Center: Single instance of `BrandIdentity` (`bylineVisibility="always"`) — duplicated logo above the card was removed.
  - Right: Inline `ThemeSwitcher` (`variant="adaptive" compact`, showing compact cycler below `lg` and full `Light | Dark | System` radiogroup on desktop) paired with a Help link (`/help?from=%2Fsign-in`).
- **Floating Bottom-Right Switcher Removed on `/sign-in`:** `HomeThemeSwitcher.tsx` hides on `/sign-in`, `/settings`, and `/help` because theme controls already live in `AuthHeader` / `SecondaryPageLayout`.
- **Single Centered Card (`AuthCard.tsx`):**
  - Single semantic `<h1>` per page (`Welcome back`, `Create your account`, `Reset your password`, or `Check your inbox`).
  - Top primary federated action: `Continue with Google` button (`min-h-12`).
  - Clean `or` hairline separator followed by email/password fields with `min-h-12` hit targets and native browser autocomplete attributes (`email`, `current-password`, `new-password`).
  - Mode switches use calm inline text links (`Create account` / `Sign in` / `Forgot password?`) instead of heavy segmented pill tabs.

## Responsive & Theme Support
- **Mobile (`320px–374px`):** `AuthHeader` uses `flex items-center justify-between gap-1.5` with scaled compact wordmark typography (`text-[13.5px]` wordmark, `min-h-11 min-w-11` Back/Help icon touch targets) so `"Resume Buddy / by SkillBridge"` renders in full without overlapping `ThemeSwitcher` (`verified at 320x640`).
- **Larger Mobile through Desktop (`>= 375px`):** Transitions cleanly into `grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]` so the brand mark remains centered within `8px` horizontally on `1440px`.
- **Themes:** Supports Light, Dark, and System modes seamlessly (`text-accent` high-contrast links in light mode, `dark:text-emerald-300` in dark mode).

## Verified Screenshot Matrix (`docs/auth-review/`)
- `signin-desktop-light.png` (`1440x900`)
- `signin-desktop-dark.png` (`1440x900`)
- `signin-error-desktop-light.png` (`1440x900`)
- `signup-desktop-light.png` (`1440x900`)
- `reset-desktop-light.png` (`1440x900`)
- `reset-sent-desktop-light.png` (`1440x900`)
- `signin-mobile-light.png` (`390x844`)
- `signup-mobile-light.png` (`390x844`)
- `signin-mobile-dark.png` (`390x844`)
- `signin-mobile-320-light.png` (`320x640`)
